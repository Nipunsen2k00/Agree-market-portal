const { Pool, types } = require('pg');

types.setTypeParser(1700, (val) => (val === null ? null : parseFloat(val))); // NUMERIC -> number
types.setTypeParser(1082, (val) => val); // DATE -> 'YYYY-MM-DD'

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set. Copy .env.example to .env');
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DB_SSL === 'false' ? false : { rejectUnauthorized: false },
  max: 5,
  connectionTimeoutMillis: 10000, // fail fast instead of hanging when the DB is unreachable
});

pool.on('error', (err) => console.error('Unexpected Postgres error:', err.message));

module.exports = { query: (text, params) => pool.query(text, params) };
