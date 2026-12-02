const { Pool, types } = require('pg');
const { databaseUrl, dbSsl } = require('./env');

// By default pg returns NUMERIC as string and DATE as JS Date. Convert them.
types.setTypeParser(1700, (val) => (val === null ? null : parseFloat(val))); // NUMERIC -> number
types.setTypeParser(1082, (val) => val); // DATE -> 'YYYY-MM-DD'
types.setTypeParser(20, (val) => parseInt(val, 10)); // BIGINT (COUNT) -> number

const pool = new Pool({
  connectionString: databaseUrl,
  ssl: dbSsl ? { rejectUnauthorized: false } : false,
  max: 10,
  connectionTimeoutMillis: 10000, // fail fast instead of hanging when the DB is unreachable
});

pool.on('error', (err) => console.error('Unexpected Postgres error:', err.message));

module.exports = {
  pool,
  query: (text, params) => pool.query(text, params),
};
