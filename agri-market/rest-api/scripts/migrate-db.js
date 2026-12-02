/**
 * Applies the SQL files in db/migrations (in name order) WITHOUT deleting data.
 * Every migration is written to be safe to run more than once.
 * Usage:  npm run db:migrate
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

  const dir = path.join(__dirname, '..', '..', 'db', 'migrations');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();

  try {
    await client.connect();
    for (const file of files) {
      process.stdout.write(`Applying ${file} ... `);
      await client.query(fs.readFileSync(path.join(dir, file), 'utf8'));
      console.log('done');
    }
    const { rows } = await client.query(`
      SELECT (SELECT COUNT(*) FROM users)                         AS users,
             (SELECT COUNT(*) FROM market_prices)                 AS market_prices,
             (SELECT COUNT(DISTINCT price_date) FROM market_prices) AS price_days,
             (SELECT COUNT(*) FROM reviews)                       AS reviews,
             (SELECT COUNT(*) FROM notifications)                 AS notifications`);
    console.table(rows[0]);
    console.log('Migration complete. Admin login: admin@agri.lk / password123');
  } catch (err) {
    console.error('\nMigration failed:', err.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

run();
