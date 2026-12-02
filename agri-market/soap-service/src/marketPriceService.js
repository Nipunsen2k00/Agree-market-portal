/**
 * SOAP service implementation.
 * The object structure must match the WSDL:  Service name -> Port name -> Operations
 *
 * node-soap parses the incoming SOAP XML into `args` (a JS object), calls the
 * operation, and serializes the returned object back into a SOAP XML response.
 * Throwing { Fault: {...} } sends a SOAP Fault instead.
 */
const db = require('./db');

// Credentials a client must send in the WS-Security UsernameToken header to
// call protected operations (UpdateMarketPrice).
const SOAP_ADMIN_USER = process.env.SOAP_ADMIN_USER || 'agri-admin';
const SOAP_ADMIN_PASSWORD = process.env.SOAP_ADMIN_PASSWORD || 'admin-secret';

/** Builds a SOAP 1.1 Fault */
function soapFault(message, errorCode, code = 'soap:Client') {
  return {
    Fault: {
      faultcode: code,
      faultstring: message,
      detail: { errorCode },
      statusCode: 500, // SOAP 1.1 requires HTTP 500 for faults
    },
  };
}

async function findCrop(cropName) {
  if (typeof cropName !== 'string' || !cropName.trim()) {
    throw soapFault('cropName is required', 'INVALID_INPUT');
  }
  const { rows } = await db.query('SELECT id, name, unit FROM crops WHERE LOWER(name) = LOWER($1)', [cropName.trim()]);
  if (!rows.length) throw soapFault(`Crop "${cropName}" not found`, 'CROP_NOT_FOUND');
  return rows[0];
}

const round = (n) => Math.round(n * 100) / 100;

/** Reads a value that node-soap may parse as a string or as { $value, attributes }. */
const textOf = (v) => (v && typeof v === 'object' ? v.$value : v);

/**
 * WS-Security check. The SOAP <Header> must contain:
 *   <wsse:Security><wsse:UsernameToken>
 *     <wsse:Username>..</wsse:Username><wsse:Password Type="...#PasswordText">..</wsse:Password>
 *   </wsse:UsernameToken></wsse:Security>
 * node-soap gives us the parsed <Header> as the 3rd argument of the operation.
 */
function requireWsSecurity(headers) {
  const token = headers && headers.Security && headers.Security.UsernameToken;
  if (!token) {
    throw soapFault('WS-Security UsernameToken header is required for this operation', 'AUTH_REQUIRED');
  }
  const username = textOf(token.Username);
  const password = textOf(token.Password);
  if (username !== SOAP_ADMIN_USER || password !== SOAP_ADMIN_PASSWORD) {
    throw soapFault('Invalid WS-Security username or password', 'AUTH_FAILED');
  }
  return username;
}

// ---------------------------------------------------------------- Operations

async function GetCropList() {
  const { rows } = await db.query('SELECT id, name, category, unit FROM crops ORDER BY name');
  return { Crop: rows };
}

async function GetMarketPrice(args) {
  const crop = await findCrop(args.cropName);
  const params = [crop.id];
  let marketFilter = '';
  if (args.market) {
    params.push(args.market.trim());
    marketFilter = 'AND LOWER(mp.market) = LOWER($2)';
  }

  // Latest price per market + the price about 7 days earlier for the weekly change %
  const { rows } = await db.query(
    `SELECT DISTINCT ON (mp.market)
            mp.market, mp.min_price, mp.max_price, mp.avg_price, mp.price_date,
            (SELECT p.avg_price FROM market_prices p
              WHERE p.crop_id = mp.crop_id AND p.market = mp.market AND p.price_date <= mp.price_date - 7
              ORDER BY p.price_date DESC LIMIT 1) AS prev_avg
     FROM market_prices mp
     WHERE mp.crop_id = $1 ${marketFilter}
     ORDER BY mp.market, mp.price_date DESC`,
    params
  );

  if (args.market && !rows.length) {
    throw soapFault(`No prices for "${crop.name}" in market "${args.market}"`, 'MARKET_NOT_FOUND');
  }

  return {
    cropName: crop.name,
    unit: crop.unit,
    count: rows.length,
    Price: rows.map((r) => ({
      market: r.market,
      minPrice: r.min_price,
      maxPrice: r.max_price,
      avgPrice: r.avg_price,
      weeklyChange: r.prev_avg ? round(((r.avg_price - r.prev_avg) / r.prev_avg) * 100) : 0,
      priceDate: r.price_date,
    })),
  };
}

async function CheckFairPrice(args) {
  const crop = await findCrop(args.cropName);
  const offered = Number(args.offeredPrice);
  if (!Number.isFinite(offered) || offered <= 0) {
    throw soapFault('offeredPrice must be a positive number', 'INVALID_INPUT');
  }

  const { rows } = await db.query(
    `WITH latest AS (
       SELECT DISTINCT ON (market) min_price, max_price, avg_price
       FROM market_prices WHERE crop_id = $1
       ORDER BY market, price_date DESC)
     SELECT MIN(min_price) AS min, MAX(max_price) AS max, AVG(avg_price) AS avg FROM latest`,
    [crop.id]
  );
  const { min, max, avg } = rows[0];
  if (avg === null) throw soapFault(`No market data for "${crop.name}"`, 'CROP_NOT_FOUND');

  let verdict = 'FAIR';
  let message = `Rs. ${offered} is within the market range (Rs. ${min} - Rs. ${max}).`;
  if (offered < min) {
    verdict = 'LOW';
    message = `Rs. ${offered} is below the lowest market price (Rs. ${min}). The farmer may be under-selling.`;
  } else if (offered > max) {
    verdict = 'HIGH';
    message = `Rs. ${offered} is above the highest market price (Rs. ${max}). Buyers may find it expensive.`;
  }

  return {
    cropName: crop.name,
    offeredPrice: offered,
    minPrice: min,
    maxPrice: max,
    avgPrice: round(avg),
    verdict,
    message,
  };
}

async function GetMarketList() {
  const { rows } = await db.query('SELECT DISTINCT market FROM market_prices ORDER BY market');
  return { market: rows.map((r) => r.market) };
}

/** Daily average price for the last N days (all markets, or one market). Used for trend charts. */
async function GetPriceHistory(args) {
  const crop = await findCrop(args.cropName);
  const days = args.days === undefined || args.days === '' ? 30 : Number(args.days);
  if (!Number.isInteger(days) || days < 1 || days > 90) {
    throw soapFault('days must be a whole number between 1 and 90', 'INVALID_INPUT');
  }

  const params = [crop.id, days];
  let marketFilter = '';
  if (args.market) {
    params.push(args.market.trim());
    marketFilter = 'AND LOWER(market) = LOWER($3)';
  }

  const { rows } = await db.query(
    `SELECT price_date, AVG(avg_price) AS avg, MIN(min_price) AS min, MAX(max_price) AS max
     FROM market_prices
     WHERE crop_id = $1 AND price_date > CURRENT_DATE - $2::int ${marketFilter}
     GROUP BY price_date
     ORDER BY price_date`,
    params
  );
  if (args.market && !rows.length) {
    throw soapFault(`No prices for "${crop.name}" in market "${args.market}"`, 'MARKET_NOT_FOUND');
  }

  const first = rows.length ? rows[0].avg : 0;
  const last = rows.length ? rows[rows.length - 1].avg : 0;
  return {
    cropName: crop.name,
    market: args.market ? args.market.trim() : 'ALL',
    days,
    changePercent: first ? round(((last - first) / first) * 100) : 0,
    Point: rows.map((r) => ({
      date: r.price_date,
      avgPrice: round(r.avg),
      minPrice: r.min,
      maxPrice: r.max,
    })),
  };
}

/**
 * PROTECTED operation (WS-Security). Publishes today's (or a given day's) price
 * for a crop in a market. Insert or update ("upsert").
 */
async function UpdateMarketPrice(args, callback, headers) {
  const publishedBy = requireWsSecurity(headers);
  const crop = await findCrop(args.cropName);

  const market = typeof args.market === 'string' ? args.market.trim() : '';
  if (market.length < 2 || market.length > 60) throw soapFault('market must be 2-60 characters', 'INVALID_INPUT');

  const min = Number(args.minPrice);
  const max = Number(args.maxPrice);
  if (!Number.isFinite(min) || !Number.isFinite(max) || min <= 0 || max < min) {
    throw soapFault('minPrice and maxPrice must be positive and maxPrice >= minPrice', 'INVALID_INPUT');
  }

  const priceDate = args.priceDate || null; // null -> the database's CURRENT_DATE
  if (priceDate && !/^\d{4}-\d{2}-\d{2}$/.test(priceDate)) throw soapFault('priceDate must be YYYY-MM-DD', 'INVALID_INPUT');

  const avg = round((min + max) / 2);
  const { rows } = await db.query(
    `INSERT INTO market_prices (crop_id, market, min_price, max_price, avg_price, price_date)
     VALUES ($1, $2, $3, $4, $5, COALESCE($6::date, CURRENT_DATE))
     ON CONFLICT (crop_id, market, price_date)
     DO UPDATE SET min_price = EXCLUDED.min_price, max_price = EXCLUDED.max_price, avg_price = EXCLUDED.avg_price
     RETURNING (xmax = 0) AS inserted, price_date`,
    [crop.id, market, min, max, avg, priceDate]
  );

  return {
    status: rows[0].inserted ? 'CREATED' : 'UPDATED',
    cropName: crop.name,
    market,
    minPrice: min,
    maxPrice: max,
    avgPrice: avg,
    priceDate: rows[0].price_date,
    publishedBy,
  };
}

module.exports = {
  MarketPriceService: {
    MarketPricePort: {
      GetCropList,
      GetMarketList,
      GetMarketPrice,
      CheckFairPrice,
      GetPriceHistory,
      UpdateMarketPrice,
    },
  },
};
