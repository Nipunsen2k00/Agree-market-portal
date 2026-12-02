const db = require('../config/db');

// GET /api/admin/users?role=farmer
async function users(req, res) {
  const params = [];
  let where = '';
  if (req.query.role) {
    params.push(req.query.role);
    where = 'WHERE u.role = $1';
  }
  const { rows } = await db.query(
    `SELECT u.id, u.full_name, u.email, u.role, u.phone, u.district, u.created_at,
            (SELECT COUNT(*) FROM listings l WHERE l.farmer_id = u.id) AS listings,
            (SELECT COUNT(*) FROM orders o WHERE o.buyer_id = u.id) AS orders
     FROM users u ${where}
     ORDER BY u.created_at DESC`,
    params
  );
  res.json({
    success: true,
    count: rows.length,
    data: rows.map((r) => ({
      id: r.id,
      fullName: r.full_name,
      email: r.email,
      role: r.role,
      phone: r.phone,
      district: r.district,
      listings: r.listings,
      orders: r.orders,
      createdAt: r.created_at,
    })),
  });
}

module.exports = { users };
