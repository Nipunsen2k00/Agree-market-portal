const db = require('../config/db');
const ApiError = require('../utils/ApiError');

// GET /api/farmers/:id  - public farmer profile
async function profile(req, res) {
  const { rows } = await db.query(
    `SELECT u.id, u.full_name, u.district, u.created_at,
            (SELECT COUNT(*) FROM listings l WHERE l.farmer_id = u.id AND l.status = 'available') AS active_listings,
            (SELECT COUNT(*) FROM orders o JOIN listings l ON l.id = o.listing_id
              WHERE l.farmer_id = u.id AND o.status = 'completed') AS completed_orders,
            (SELECT ROUND(AVG(rating)::numeric, 1) FROM reviews WHERE farmer_id = u.id) AS rating,
            (SELECT COUNT(*) FROM reviews WHERE farmer_id = u.id) AS review_count
     FROM users u WHERE u.id = $1 AND u.role = 'farmer'`,
    [req.params.id]
  );
  if (!rows.length) throw ApiError.notFound(`Farmer ${req.params.id} not found`);
  const f = rows[0];
  res.json({
    success: true,
    data: {
      id: f.id,
      name: f.full_name,
      district: f.district,
      memberSince: f.created_at,
      activeListings: f.active_listings,
      completedOrders: f.completed_orders,
      rating: f.rating || 0,
      reviewCount: f.review_count,
    },
    _links: {
      self: { href: `/api/farmers/${f.id}` },
      reviews: { href: `/api/farmers/${f.id}/reviews` },
    },
  });
}

// GET /api/farmers/:id/reviews
async function reviews(req, res) {
  const { rows } = await db.query(
    `SELECT r.id, r.order_id, r.rating, r.comment, r.created_at, u.full_name AS buyer_name, c.name AS crop_name
     FROM reviews r
     JOIN users u ON u.id = r.buyer_id
     JOIN orders o ON o.id = r.order_id
     JOIN listings l ON l.id = o.listing_id
     JOIN crops c ON c.id = l.crop_id
     WHERE r.farmer_id = $1
     ORDER BY r.created_at DESC`,
    [req.params.id]
  );
  const avg = rows.length ? Math.round((rows.reduce((s, r) => s + r.rating, 0) / rows.length) * 10) / 10 : 0;
  // Count of each star value, e.g. { "5": 3, "4": 1, ... }
  const distribution = [5, 4, 3, 2, 1].reduce((acc, n) => ({ ...acc, [n]: rows.filter((r) => r.rating === n).length }), {});

  res.json({
    success: true,
    count: rows.length,
    averageRating: avg,
    distribution,
    data: rows.map((r) => ({
      id: r.id,
      orderId: r.order_id,
      rating: r.rating,
      comment: r.comment,
      buyerName: r.buyer_name,
      cropName: r.crop_name,
      createdAt: r.created_at,
    })),
  });
}

module.exports = { profile, reviews };
