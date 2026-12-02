const db = require('../config/db');
const ApiError = require('../utils/ApiError');
const marketPriceService = require('../services/marketPriceSoapClient');
const { getWeather } = require('../services/weatherService');

// Farmer rating comes from the reviews table (average of all reviews for that farmer)
const BASE_SELECT = `
  SELECT l.*, c.name AS crop_name, c.category, u.full_name AS farmer_name, u.phone AS farmer_phone,
         COALESCE(rv.avg_rating, 0) AS farmer_rating, COALESCE(rv.review_count, 0) AS farmer_reviews
  FROM listings l
  JOIN crops c ON c.id = l.crop_id
  JOIN users u ON u.id = l.farmer_id
  LEFT JOIN (
    SELECT farmer_id, ROUND(AVG(rating)::numeric, 1) AS avg_rating, COUNT(*) AS review_count
    FROM reviews GROUP BY farmer_id
  ) rv ON rv.farmer_id = l.farmer_id`;

/** HATEOAS: links tell the client what it can do next with this resource. */
const listingLinks = (id) => ({
  self: { href: `/api/listings/${id}`, method: 'GET' },
  insights: { href: `/api/listings/${id}/insights`, method: 'GET' },
  order: { href: '/api/orders', method: 'POST' },
  update: { href: `/api/listings/${id}`, method: 'PUT' },
  delete: { href: `/api/listings/${id}`, method: 'DELETE' },
});

const toListing = (r) => ({
  id: r.id,
  title: r.title,
  description: r.description,
  crop: { id: r.crop_id, name: r.crop_name, category: r.category },
  quantity: r.quantity,
  unit: r.unit,
  pricePerUnit: r.price_per_unit,
  district: r.district,
  status: r.status,
  farmer: {
    id: r.farmer_id,
    name: r.farmer_name,
    phone: r.farmer_phone,
    rating: r.farmer_rating,
    reviewCount: r.farmer_reviews,
  },
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  _links: listingLinks(r.id),
});

async function findListing(id) {
  const { rows } = await db.query(`${BASE_SELECT} WHERE l.id = $1`, [id]);
  if (!rows.length) throw ApiError.notFound(`Listing ${id} not found`);
  return rows[0];
}

/**
 * Asks the SOAP service whether the farmer's price is fair.
 * If the SOAP service is down we still save the listing (priceCheck = UNAVAILABLE).
 */
async function tryPriceCheck(cropName, price) {
  try {
    const { data } = await marketPriceService.checkFairPrice(cropName, price);
    return data;
  } catch (err) {
    return { verdict: 'UNAVAILABLE', message: `Price check skipped: ${err.message}` };
  }
}

const SORTS = {
  newest: 'l.created_at DESC',
  price_asc: 'l.price_per_unit ASC',
  price_desc: 'l.price_per_unit DESC',
  quantity_desc: 'l.quantity DESC',
  rating_desc: 'farmer_rating DESC, l.created_at DESC',
};

// GET /api/listings?search=&cropId=&district=&minPrice=&maxPrice=&sort=&page=&limit=
async function list(req, res) {
  const { search, cropId, district, minPrice, maxPrice } = req.query;
  const sort = SORTS[req.query.sort] ? req.query.sort : 'newest';
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 9;

  const where = ["l.status = 'available'", 'l.quantity > 0'];
  const params = [];

  if (search) { params.push(`%${search}%`); where.push(`(l.title ILIKE $${params.length} OR c.name ILIKE $${params.length})`); }
  if (cropId) { params.push(cropId); where.push(`l.crop_id = $${params.length}`); }
  if (district) { params.push(district); where.push(`l.district = $${params.length}`); }
  if (minPrice) { params.push(minPrice); where.push(`l.price_per_unit >= $${params.length}`); }
  if (maxPrice) { params.push(maxPrice); where.push(`l.price_per_unit <= $${params.length}`); }

  const whereSql = `WHERE ${where.join(' AND ')}`;
  const countResult = await db.query(
    `SELECT COUNT(*) AS n FROM listings l JOIN crops c ON c.id = l.crop_id ${whereSql}`,
    params
  );
  const total = countResult.rows[0].n;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  const { rows } = await db.query(
    `${BASE_SELECT} ${whereSql} ORDER BY ${SORTS[sort]} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, (page - 1) * limit]
  );

  // Pagination links (keep the other query parameters)
  const linkFor = (p) => {
    const qs = new URLSearchParams({ ...req.query, page: String(p), limit: String(limit) });
    return `/api/listings?${qs}`;
  };

  res.json({
    success: true,
    count: rows.length,
    pagination: { page, limit, total, totalPages, sort },
    _links: {
      self: { href: linkFor(page) },
      ...(page > 1 ? { prev: { href: linkFor(page - 1) } } : {}),
      ...(page < totalPages ? { next: { href: linkFor(page + 1) } } : {}),
    },
    data: rows.map(toListing),
  });
}

// GET /api/listings/mine  (farmer)
async function mine(req, res) {
  const { rows } = await db.query(`${BASE_SELECT} WHERE l.farmer_id = $1 ORDER BY l.created_at DESC`, [req.user.id]);
  res.json({ success: true, count: rows.length, data: rows.map(toListing) });
}

// GET /api/listings/:id
async function getById(req, res) {
  res.json({ success: true, data: toListing(await findListing(req.params.id)) });
}

/**
 * GET /api/listings/:id/insights
 *
 * SERVICE COMPOSITION (orchestration): one REST call from the browser, and this
 * API calls 3 back-end services IN PARALLEL and merges the results:
 *   1. SOAP  CheckFairPrice   - is the listing price fair?
 *   2. SOAP  GetPriceHistory  - 14-day market trend for the crop
 *   3. REST  Open-Meteo       - weather in the farm's district
 *   (+ the farmer's latest reviews from our database)
 * Promise.allSettled means one failed service does not break the whole page.
 */
async function insights(req, res) {
  const listing = toListing(await findListing(req.params.id));
  const started = Date.now();

  const timed = async (fn) => {
    const t = Date.now();
    const value = await fn();
    return { value, ms: Date.now() - t };
  };

  const [fair, history, weather, reviews] = await Promise.allSettled([
    timed(() => marketPriceService.checkFairPrice(listing.crop.name, listing.pricePerUnit)),
    timed(() => marketPriceService.getPriceHistory(listing.crop.name, { days: 14 })),
    timed(() => getWeather(listing.district)),
    timed(() => db.query(
      `SELECT r.rating, r.comment, r.created_at, u.full_name AS buyer_name
       FROM reviews r JOIN users u ON u.id = r.buyer_id
       WHERE r.farmer_id = $1 ORDER BY r.created_at DESC LIMIT 5`,
      [listing.farmer.id]
    )),
  ]);

  const pick = (result, map) => (result.status === 'fulfilled' ? map(result.value.value) : null);
  const trace = (name, type, result) => ({
    service: name,
    type,
    status: result.status === 'fulfilled' ? 'OK' : 'FAILED',
    ms: result.status === 'fulfilled' ? result.value.ms : null,
    error: result.status === 'rejected' ? result.reason.message : undefined,
  });

  res.json({
    success: true,
    data: {
      listing,
      priceCheck: pick(fair, (v) => v.data),
      priceHistory: pick(history, (v) => v.data),
      weather: pick(weather, (v) => v),
      reviews: pick(reviews, (v) => v.rows.map((r) => ({
        rating: r.rating, comment: r.comment, buyerName: r.buyer_name, createdAt: r.created_at,
      }))),
    },
    composition: {
      totalMs: Date.now() - started,
      calls: [
        trace('MarketPriceService.CheckFairPrice', 'SOAP', fair),
        trace('MarketPriceService.GetPriceHistory', 'SOAP', history),
        trace('Open-Meteo forecast', 'REST (external)', weather),
        trace('PostgreSQL reviews', 'SQL', reviews),
      ],
    },
  });
}

// POST /api/listings  (farmer)
async function create(req, res) {
  const { cropId, title, description, quantity, unit, pricePerUnit, district } = req.body;

  const crop = await db.query('SELECT name FROM crops WHERE id = $1', [cropId]);
  if (!crop.rows.length) throw ApiError.badRequest(`Crop ${cropId} does not exist`);

  const { rows } = await db.query(
    `INSERT INTO listings (farmer_id, crop_id, title, description, quantity, unit, price_per_unit, district)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [req.user.id, cropId, title, description || null, quantity, unit, pricePerUnit, district]
  );

  const listing = toListing(await findListing(rows[0].id));
  const priceCheck = await tryPriceCheck(crop.rows[0].name, pricePerUnit);

  res.status(201).location(`/api/listings/${listing.id}`).json({ success: true, data: listing, priceCheck });
}

// PUT /api/listings/:id  (owner farmer)
async function update(req, res) {
  const existing = await findListing(req.params.id);
  if (existing.farmer_id !== req.user.id) throw ApiError.forbidden('You can only edit your own listings');

  const fields = {
    title: req.body.title,
    description: req.body.description,
    quantity: req.body.quantity,
    unit: req.body.unit,
    price_per_unit: req.body.pricePerUnit,
    district: req.body.district,
  };
  const sets = [];
  const params = [];
  Object.entries(fields).forEach(([column, value]) => {
    if (value !== undefined) { params.push(value); sets.push(`${column} = $${params.length}`); }
  });
  if (!sets.length) throw ApiError.badRequest('No fields to update');

  // Restocking a sold-out listing makes it available again (and 0 marks it sold out).
  if (req.body.quantity !== undefined) {
    params.push(Number(req.body.quantity) > 0 ? 'available' : 'sold_out');
    sets.push(`status = $${params.length}`);
  }
  sets.push('updated_at = NOW()');
  params.push(req.params.id);

  await db.query(`UPDATE listings SET ${sets.join(', ')} WHERE id = $${params.length}`, params);

  const listing = toListing(await findListing(req.params.id));
  const priceCheck = req.body.pricePerUnit !== undefined
    ? await tryPriceCheck(listing.crop.name, listing.pricePerUnit)
    : undefined;

  res.json({ success: true, data: listing, ...(priceCheck ? { priceCheck } : {}) });
}

// DELETE /api/listings/:id  (owner farmer)
async function remove(req, res) {
  const existing = await findListing(req.params.id);
  if (existing.farmer_id !== req.user.id) throw ApiError.forbidden('You can only delete your own listings');

  const active = await db.query(
    "SELECT COUNT(*) AS n FROM orders WHERE listing_id = $1 AND status IN ('pending', 'accepted')",
    [req.params.id]
  );
  if (active.rows[0].n > 0) throw ApiError.conflict('This listing has active orders and cannot be deleted');

  await db.query('DELETE FROM listings WHERE id = $1', [req.params.id]);
  res.status(204).send();
}

module.exports = { list, mine, getById, insights, create, update, remove };
