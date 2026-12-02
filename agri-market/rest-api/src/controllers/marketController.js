/**
 * REST endpoints that are backed by the SOAP Market Price Service.
 * The frontend only talks JSON/REST; this layer translates to SOAP/XML.
 * Add ?debug=true to any endpoint to also receive the raw SOAP XML.
 */
const marketPriceService = require('../services/marketPriceSoapClient');

const wantsDebug = (req) => req.query.debug === 'true' || req.query.debug === '1';

const send = (req, res, { data, soap }, status = 200) =>
  res.status(status).json({ success: true, source: 'SOAP MarketPriceService', data, ...(wantsDebug(req) ? { soap } : {}) });

// GET /api/market/crops
async function crops(req, res) {
  send(req, res, await marketPriceService.getCropList());
}

// GET /api/market/markets
async function markets(req, res) {
  send(req, res, await marketPriceService.getMarketList());
}

// GET /api/market/prices/:cropName?market=Dambulla
async function prices(req, res) {
  send(req, res, await marketPriceService.getMarketPrice(req.params.cropName, req.query.market));
}

// GET /api/market/history/:cropName?market=Dambulla&days=30
async function history(req, res) {
  send(req, res, await marketPriceService.getPriceHistory(req.params.cropName, {
    market: req.query.market,
    days: req.query.days,
  }));
}

// POST /api/market/check-price   { "cropName": "Carrot", "offeredPrice": 250 }
async function checkPrice(req, res) {
  send(req, res, await marketPriceService.checkFairPrice(req.body.cropName, req.body.offeredPrice));
}

// POST /api/admin/market-prices  (admin) -> SOAP UpdateMarketPrice with WS-Security
async function publishPrice(req, res) {
  const result = await marketPriceService.updateMarketPrice(req.body);
  send(req, res, result, result.data.status === 'CREATED' ? 201 : 200);
}

module.exports = { crops, markets, prices, history, checkPrice, publishPrice };
