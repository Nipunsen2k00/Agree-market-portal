/**
 * Dashboard statistics. One endpoint, different data per role:
 *   farmer -> sales, revenue, top crops, rating
 *   buyer  -> spending, orders, favourite crops
 *   admin  -> whole platform
 * All numbers are calculated in SQL (aggregate functions + GROUP BY).
 */
const db = require('../config/db');

// Revenue / spending per day for the last 30 days (days without orders = 0)
const dailySeries = (filterSql) => `
  SELECT d::date AS date, COALESCE(SUM(o.total_price), 0) AS amount, COUNT(o.id) AS orders
  FROM generate_series(CURRENT_DATE - 29, CURRENT_DATE, INTERVAL '1 day') AS d
  LEFT JOIN orders o ON o.created_at::date = d::date AND o.status IN ('accepted', 'completed') ${filterSql}
  GROUP BY d ORDER BY d`;

async function farmerStats(userId) {
  const [totals, byStatus, byCrop, series, rating] = await Promise.all([
    db.query(
      `SELECT
         (SELECT COUNT(*) FROM listings WHERE farmer_id = $1 AND status = 'available') AS active_listings,
         (SELECT COUNT(*) FROM listings WHERE farmer_id = $1 AND status = 'sold_out') AS sold_out_listings,
         COALESCE(SUM(o.total_price) FILTER (WHERE o.status = 'completed'), 0) AS revenue,
         COALESCE(SUM(o.total_price) FILTER (WHERE o.status IN ('pending', 'accepted')), 0) AS pipeline,
         COALESCE(SUM(o.quantity) FILTER (WHERE o.status = 'completed'), 0) AS quantity_sold,
         COUNT(DISTINCT o.buyer_id) AS customers
       FROM orders o JOIN listings l ON l.id = o.listing_id WHERE l.farmer_id = $1`,
      [userId]
    ),
    db.query(
      `SELECT o.status, COUNT(*) AS n FROM orders o JOIN listings l ON l.id = o.listing_id
       WHERE l.farmer_id = $1 GROUP BY o.status`,
      [userId]
    ),
    db.query(
      `SELECT c.name AS label, SUM(o.total_price) AS value
       FROM orders o JOIN listings l ON l.id = o.listing_id JOIN crops c ON c.id = l.crop_id
       WHERE l.farmer_id = $1 AND o.status IN ('accepted', 'completed')
       GROUP BY c.name ORDER BY value DESC LIMIT 6`,
      [userId]
    ),
    db.query(dailySeries('AND o.listing_id IN (SELECT id FROM listings WHERE farmer_id = $1)'), [userId]),
    db.query('SELECT ROUND(AVG(rating)::numeric, 1) AS avg, COUNT(*) AS n FROM reviews WHERE farmer_id = $1', [userId]),
  ]);

  const t = totals.rows[0];
  return {
    role: 'farmer',
    cards: [
      { key: 'revenue', label: 'Revenue (completed)', value: t.revenue, format: 'money' },
      { key: 'pipeline', label: 'Pending / accepted value', value: t.pipeline, format: 'money' },
      { key: 'active_listings', label: 'Active listings', value: t.active_listings },
      { key: 'customers', label: 'Customers', value: t.customers },
      { key: 'quantity_sold', label: 'Quantity sold', value: t.quantity_sold },
      { key: 'rating', label: `Rating (${rating.rows[0].n} reviews)`, value: rating.rows[0].avg || 0, format: 'rating' },
    ],
    ordersByStatus: Object.fromEntries(byStatus.rows.map((r) => [r.status, r.n])),
    topCrops: byCrop.rows,
    series: { label: 'Sales per day (Rs.)', points: series.rows },
  };
}

async function buyerStats(userId) {
  const [totals, byStatus, byCrop, series] = await Promise.all([
    db.query(
      `SELECT COUNT(*) AS orders,
              COALESCE(SUM(o.total_price) FILTER (WHERE o.status IN ('accepted', 'completed')), 0) AS spent,
              COALESCE(AVG(o.total_price), 0) AS avg_order,
              COUNT(DISTINCT l.farmer_id) AS farmers
       FROM orders o JOIN listings l ON l.id = o.listing_id WHERE o.buyer_id = $1`,
      [userId]
    ),
    db.query('SELECT status, COUNT(*) AS n FROM orders WHERE buyer_id = $1 GROUP BY status', [userId]),
    db.query(
      `SELECT c.name AS label, SUM(o.quantity) AS value
       FROM orders o JOIN listings l ON l.id = o.listing_id JOIN crops c ON c.id = l.crop_id
       WHERE o.buyer_id = $1 AND o.status IN ('accepted', 'completed')
       GROUP BY c.name ORDER BY value DESC LIMIT 6`,
      [userId]
    ),
    db.query(dailySeries('AND o.buyer_id = $1'), [userId]),
  ]);
  const t = totals.rows[0];
  return {
    role: 'buyer',
    cards: [
      { key: 'spent', label: 'Total spent', value: t.spent, format: 'money' },
      { key: 'orders', label: 'Orders placed', value: t.orders },
      { key: 'avg_order', label: 'Average order', value: Math.round(t.avg_order * 100) / 100, format: 'money' },
      { key: 'farmers', label: 'Farmers bought from', value: t.farmers },
    ],
    ordersByStatus: Object.fromEntries(byStatus.rows.map((r) => [r.status, r.n])),
    topCrops: byCrop.rows.map((r) => ({ ...r, unit: 'kg' })),
    series: { label: 'Spending per day (Rs.)', points: series.rows },
  };
}

async function adminStats() {
  const [totals, users, byStatus, byCrop, series] = await Promise.all([
    db.query(
      `SELECT (SELECT COUNT(*) FROM listings WHERE status = 'available') AS active_listings,
              (SELECT COUNT(*) FROM orders) AS orders,
              (SELECT COALESCE(SUM(total_price), 0) FROM orders WHERE status IN ('accepted', 'completed')) AS gmv,
              (SELECT COUNT(*) FROM reviews) AS reviews,
              (SELECT COUNT(DISTINCT price_date) FROM market_prices) AS price_days`
    ),
    db.query('SELECT role, COUNT(*) AS n FROM users GROUP BY role'),
    db.query('SELECT status, COUNT(*) AS n FROM orders GROUP BY status'),
    db.query(
      `SELECT c.name AS label, SUM(o.total_price) AS value
       FROM orders o JOIN listings l ON l.id = o.listing_id JOIN crops c ON c.id = l.crop_id
       WHERE o.status IN ('accepted', 'completed') GROUP BY c.name ORDER BY value DESC LIMIT 6`
    ),
    db.query(dailySeries('')),
  ]);
  const t = totals.rows[0];
  const u = Object.fromEntries(users.rows.map((r) => [r.role, r.n]));
  return {
    role: 'admin',
    cards: [
      { key: 'gmv', label: 'Total sales value', value: t.gmv, format: 'money' },
      { key: 'orders', label: 'Orders', value: t.orders },
      { key: 'farmers', label: 'Farmers', value: u.farmer || 0 },
      { key: 'buyers', label: 'Buyers', value: u.buyer || 0 },
      { key: 'active_listings', label: 'Active listings', value: t.active_listings },
      { key: 'price_days', label: 'Days of price data', value: t.price_days },
    ],
    ordersByStatus: Object.fromEntries(byStatus.rows.map((r) => [r.status, r.n])),
    topCrops: byCrop.rows,
    series: { label: 'Platform sales per day (Rs.)', points: series.rows },
  };
}

// GET /api/stats/me
async function me(req, res) {
  const fn = { farmer: farmerStats, buyer: buyerStats, admin: adminStats }[req.user.role];
  res.json({ success: true, data: await fn(req.user.id) });
}

module.exports = { me };
