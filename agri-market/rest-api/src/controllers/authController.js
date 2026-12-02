const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { jwtSecret, jwtExpiresIn } = require('../config/env');
const ApiError = require('../utils/ApiError');
const { notifyAdmins } = require('../services/notificationService');

const toUser = (row) => ({
  id: row.id,
  fullName: row.full_name,
  email: row.email,
  role: row.role,
  phone: row.phone,
  district: row.district,
});

const signToken = (user) =>
  jwt.sign({ sub: user.id, role: user.role, name: user.full_name }, jwtSecret, { expiresIn: jwtExpiresIn });

// POST /api/auth/register
async function register(req, res) {
  const { fullName, email, password, role, phone, district } = req.body;

  const existing = await db.query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rows.length) throw ApiError.conflict('An account with this email already exists');

  const passwordHash = await bcrypt.hash(password, 10);
  const { rows } = await db.query(
    `INSERT INTO users (full_name, email, password_hash, role, phone, district)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [fullName, email, passwordHash, role, phone || null, district || null]
  );

  await notifyAdmins({
    type: 'user_new',
    title: 'New user registered',
    message: `${fullName} joined as a ${role}${district ? ` from ${district}` : ''}.`,
    link: '/admin',
  });

  res.status(201).location('/api/auth/me').json({ success: true, token: signToken(rows[0]), user: toUser(rows[0]) });
}

// POST /api/auth/login
async function login(req, res) {
  const { email, password } = req.body;
  const { rows } = await db.query('SELECT * FROM users WHERE email = $1', [email]);
  const user = rows[0];

  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  res.json({ success: true, token: signToken(user), user: toUser(user) });
}

// GET /api/auth/me
async function me(req, res) {
  const { rows } = await db.query('SELECT * FROM users WHERE id = $1', [req.user.id]);
  if (!rows.length) throw ApiError.notFound('User not found');
  res.json({ success: true, user: toUser(rows[0]) });
}

module.exports = { register, login, me };
