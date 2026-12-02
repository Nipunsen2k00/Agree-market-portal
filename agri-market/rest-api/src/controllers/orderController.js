const db = require('../config/db');
const ApiError = require('../utils/ApiError');
const { notify } = require('../services/notificationService');

const toOrder = (r) => ({
  id: r.id,
  status: r.status,
  quantity: r.quantity,
  unitPrice: r.unit_price,
  totalPrice: r.total_price,
  deliveryAddress: r.delivery_address,
  listing: { id: r.listing_id, title: r.listing_title, unit: r.unit, cropName: r.crop_name },
  buyer: { id: r.buyer_id, name: r.buyer_name, phone: r.buyer_phone },
  farmer: { id: r.farmer_id, name: r.farmer_name, phone: r.farmer_phone },
  review: r.review_id ? { id: r.review_id, rating: r.review_rating, comment: r.review_comment } : null,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const ORDER_SELECT = `
  SELECT o.*, l.title AS listing_title, l.unit, l.farmer_id, c.name AS crop_name,
         b.full_name AS buyer_name, b.phone AS buyer_phone,
         f.full_name AS farmer_name, f.phone AS farmer_phone,
         r.id AS review_id, r.rating AS review_rating, r.comment AS review_comment
  FROM orders o
  JOIN listings l ON l.id = o.listing_id
  JOIN crops c    ON c.id = l.crop_id
  JOIN users b    ON b.id = o.buyer_id
  JOIN users f    ON f.id = l.farmer_id
  LEFT JOIN reviews r ON r.order_id = o.id`;

/** Runs fn inside a database transaction (BEGIN / COMMIT / ROLLBACK). */
async function withTransaction(fn) {
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function findOrder(id) {
  const { rows } = await db.query(`${ORDER_SELECT} WHERE o.id = $1`, [id]);
  if (!rows.length) throw ApiError.notFound(`Order ${id} not found`);
  return rows[0];
}

// POST /api/orders  (buyer)
async function create(req, res) {
  const { listingId, quantity, deliveryAddress } = req.body;

  const orderId = await withTransaction(async (client) => {
    // FOR UPDATE locks the row so two buyers cannot buy the same stock at once.
    const { rows } = await client.query('SELECT * FROM listings WHERE id = $1 FOR UPDATE', [listingId]);
    const listing = rows[0];
    if (!listing) throw ApiError.notFound(`Listing ${listingId} not found`);
    if (listing.status !== 'available') throw ApiError.conflict('This listing is sold out');
    if (quantity > listing.quantity) {
      throw ApiError.conflict(`Only ${listing.quantity} ${listing.unit} available`);
    }

    const total = Math.round(quantity * listing.price_per_unit * 100) / 100;

    await client.query(
      `UPDATE listings
       SET quantity = quantity - $1,
           status = CASE WHEN quantity - $1 <= 0 THEN 'sold_out' ELSE status END,
           updated_at = NOW()
       WHERE id = $2`,
      [quantity, listingId]
    );

    const inserted = await client.query(
      `INSERT INTO orders (listing_id, buyer_id, quantity, unit_price, total_price, delivery_address)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [listingId, req.user.id, quantity, listing.price_per_unit, total, deliveryAddress]
    );
    return inserted.rows[0].id;
  });

  const order = toOrder(await findOrder(orderId));

  // Tell the farmer straight away (saved in DB + pushed live over SSE)
  await notify(order.farmer.id, {
    type: 'order_new',
    title: 'New order received',
    message: `${order.buyer.name} ordered ${order.quantity} ${order.listing.unit} of ${order.listing.cropName} (Rs. ${order.totalPrice}).`,
    link: '/orders',
  });

  res.status(201).location(`/api/orders/${orderId}`).json({ success: true, data: order });
}

// GET /api/orders?status=pending  (buyer: my orders, farmer: orders for my listings, admin: all)
async function list(req, res) {
  const where = [];
  const params = [];
  if (req.user.role !== 'admin') {
    params.push(req.user.id);
    where.push(`${req.user.role === 'farmer' ? 'l.farmer_id' : 'o.buyer_id'} = $${params.length}`);
  }
  if (req.query.status) {
    params.push(req.query.status);
    where.push(`o.status = $${params.length}`);
  }
  const { rows } = await db.query(
    `${ORDER_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY o.created_at DESC`,
    params
  );
  res.json({ success: true, count: rows.length, data: rows.map(toOrder) });
}

// GET /api/orders/:id  (buyer, farmer of the listing, or admin)
async function getById(req, res) {
  const order = await findOrder(req.params.id);
  const allowed = req.user.role === 'admin' || order.buyer_id === req.user.id || order.farmer_id === req.user.id;
  if (!allowed) throw ApiError.forbidden('This order does not belong to you');
  res.json({ success: true, data: toOrder(order) });
}

// Allowed status changes: role -> current status -> allowed next statuses
const TRANSITIONS = {
  farmer: { pending: ['accepted', 'rejected'], accepted: ['completed'] },
  buyer: { pending: ['cancelled'] },
};

const STATUS_TEXT = {
  accepted: 'accepted your order',
  rejected: 'rejected your order',
  completed: 'marked your order as completed',
  cancelled: 'cancelled their order',
};

// PATCH /api/orders/:id/status
async function updateStatus(req, res) {
  const { status } = req.body;
  const order = await findOrder(req.params.id);

  const isFarmer = req.user.role === 'farmer' && order.farmer_id === req.user.id;
  const isBuyer = req.user.role === 'buyer' && order.buyer_id === req.user.id;
  if (!isFarmer && !isBuyer) throw ApiError.forbidden('This order does not belong to you');

  const allowed = (TRANSITIONS[req.user.role][order.status]) || [];
  if (!allowed.includes(status)) {
    throw ApiError.conflict(`Cannot change order from "${order.status}" to "${status}"`);
  }

  await withTransaction(async (client) => {
    await client.query('UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2', [status, order.id]);

    // Rejected / cancelled orders give the stock back to the listing.
    if (status === 'rejected' || status === 'cancelled') {
      await client.query(
        `UPDATE listings SET quantity = quantity + $1, status = 'available', updated_at = NOW() WHERE id = $2`,
        [order.quantity, order.listing_id]
      );
    }
  });

  const updated = toOrder(await findOrder(order.id));

  // Notify the other party about the change
  const recipient = isFarmer ? updated.buyer : updated.farmer;
  const actor = isFarmer ? updated.farmer.name : updated.buyer.name;
  await notify(recipient.id, {
    type: `order_${status}`,
    title: `Order #${updated.id} ${status}`,
    message: `${actor} ${STATUS_TEXT[status]} for ${updated.quantity} ${updated.listing.unit} of ${updated.listing.cropName}.`
      + (status === 'completed' ? ' You can now rate the farmer.' : ''),
    link: '/orders',
  });

  res.json({ success: true, data: updated });
}

// POST /api/orders/:id/review  (buyer, completed orders only, once per order)
async function review(req, res) {
  const order = await findOrder(req.params.id);
  if (order.buyer_id !== req.user.id) throw ApiError.forbidden('You can only review your own orders');
  if (order.status !== 'completed') throw ApiError.conflict('You can review an order only after it is completed');
  if (order.review_id) throw ApiError.conflict('You have already reviewed this order');

  const { rating, comment } = req.body;
  const { rows } = await db.query(
    `INSERT INTO reviews (order_id, buyer_id, farmer_id, rating, comment)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [order.id, req.user.id, order.farmer_id, rating, comment || null]
  );

  await notify(order.farmer_id, {
    type: 'review_new',
    title: `New ${rating}★ review`,
    message: `${order.buyer_name} rated order #${order.id} (${order.crop_name}) ${rating}/5${comment ? `: "${comment}"` : '.'}`,
    link: '/dashboard',
  });

  res.status(201).location(`/api/farmers/${order.farmer_id}/reviews`).json({
    success: true,
    data: { id: rows[0].id, orderId: order.id, rating: rows[0].rating, comment: rows[0].comment, createdAt: rows[0].created_at },
  });
}

module.exports = { create, list, getById, updateStatus, review };
