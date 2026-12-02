/**
 * Creates all tables and loads sample data into the database.
 * Usage:  npm run db:setup
 * WARNING: drops existing tables first (see db/schema.sql).
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

async function run() {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set. Copy .env.example to .env first.');
    process.exit(1);
  }

  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DB_SSL === 'false' ? false : { rejectUnauthorized: false },
  });

  const dbDir = path.join(__dirname, '..', '..', 'db');
  const schema = fs.readFileSync(path.join(dbDir, 'schema.sql'), 'utf8');
  const seed = fs.readFileSync(path.join(dbDir, 'seed.sql'), 'utf8');

  try {
    await client.connect();
    console.log('Connected. Creating tables...');
    await client.query(schema);
    console.log('Loading sample data...');
    await client.query(seed);

    const { rows } = await client.query(`
      SELECT (SELECT COUNT(*) FROM users)         AS users,
             (SELECT COUNT(*) FROM crops)         AS crops,
             (SELECT COUNT(*) FROM market_prices) AS market_prices,
             (SELECT COUNT(*) FROM listings)      AS listings`);
    console.table(rows[0]);
    console.log('Database ready. Demo login: farmer@agri.lk / buyer@agri.lk  (password: password123)');
  } catch (err) {
    console.error('Database setup failed:', err.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

run();
