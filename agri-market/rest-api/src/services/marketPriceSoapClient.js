/**
 * SOAP CLIENT - consumes the Market Price SOAP Service (soap-service folder).
 *
 * Flow:  REST controller -> this client -> (SOAP/XML over HTTP POST) -> SOAP service
 *        SOAP response (XML) -> parsed to JS object by node-soap -> returned as JSON
 *
 * 1. SERVICE DISCOVERY: the WSDL address is looked up in the service registry
 *    (the SOAP service registers itself on startup). If the registry has no entry,
 *    we fall back to SOAP_WSDL_URL from .env.
 * 2. node-soap reads the WSDL and generates methods for each operation,
 *    e.g. client.GetMarketPriceAsync(args). Each call resolves to
 *    [result, rawResponseXml, soapHeader, rawRequestXml].
 * 3. WS-SECURITY: protected operations get a UsernameToken in the SOAP <Header>.
 */
const soap = require('soap');
const { soapWsdlUrl, soapUsername, soapPassword } = require('../config/env');
const registry = require('./serviceRegistry');
const ApiError = require('../utils/ApiError');

const SERVICE_NAME = 'MarketPriceService';
const clients = new Map(); // wsdlUrl -> Promise<client>

/** Finds the WSDL address: registry first, then .env fallback. */
function resolveWsdl() {
  const svc = registry.find(SERVICE_NAME);
  if (svc && svc.wsdl) return { wsdl: svc.wsdl, discoveredVia: 'service-registry' };
  return { wsdl: soapWsdlUrl, discoveredVia: 'env-fallback' };
}

/** Downloads the WSDL once per address and reuses the generated client. */
function getClient(wsdl) {
  if (!clients.has(wsdl)) {
    const p = soap.createClientAsync(wsdl).catch((err) => {
      clients.delete(wsdl); // retry on the next request
      throw err;
    });
    clients.set(wsdl, p);
  }
  return clients.get(wsdl);
}

// Maps SOAP fault error codes (sent in <detail>) to HTTP status codes.
const FAULT_STATUS = {
  CROP_NOT_FOUND: 404,
  MARKET_NOT_FOUND: 404,
  INVALID_INPUT: 400,
  AUTH_REQUIRED: 502, // our API is mis-configured, the problem is not the user's
  AUTH_FAILED: 502,
};

const toArray = (value) => {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
};

/**
 * Calls a SOAP operation and returns { result, soap } where soap contains
 * the raw XML request/response (shown in the frontend for the demo).
 * options.secure = true adds the WS-Security UsernameToken header.
 */
async function callOperation(operation, args, options = {}) {
  const { wsdl, discoveredVia } = resolveWsdl();
  let client;
  try {
    client = await getClient(wsdl);
  } catch (err) {
    throw new ApiError(502, 'Market Price SOAP service is unavailable. Is soap-service running?', {
      cause: err.message,
      wsdl,
      discoveredVia,
    });
  }

  // Every call sets (or clears) the security header, because the client is shared.
  if (options.secure) {
    client.setSecurity(new soap.WSSecurity(soapUsername, soapPassword, { passwordType: 'PasswordText', hasTimeStamp: true }));
  } else {
    client.setSecurity(null);
  }

  const meta = { operation, wsdl, discoveredVia, wsSecurity: !!options.secure };
  try {
    const [result, rawResponse, , rawRequest] = await client[`${operation}Async`](args);
    return {
      result: result || {},
      soap: { ...meta, request: rawRequest, response: rawResponse },
    };
  } catch (err) {
    const fault = err.root && err.root.Envelope && err.root.Envelope.Body && err.root.Envelope.Body.Fault;
    if (fault) {
      const errorCode = fault.detail && fault.detail.errorCode;
      throw new ApiError(FAULT_STATUS[errorCode] || 502, fault.faultstring || 'SOAP fault', {
        soapFault: { faultcode: fault.faultcode, errorCode },
        soap: { ...meta, request: client.lastRequest, response: err.body },
      });
    }
    clients.delete(wsdl); // the service may have moved - rediscover next time
    throw new ApiError(502, `SOAP call ${operation} failed`, { cause: err.message, wsdl, discoveredVia });
  }
}

/** SOAP operation: GetCropList */
async function getCropList() {
  const { result, soap: xml } = await callOperation('GetCropList', {});
  const crops = toArray(result.Crop).map((c) => ({
    id: Number(c.id),
    name: c.name,
    category: c.category,
    unit: c.unit,
  }));
  return { data: crops, soap: xml };
}

/** SOAP operation: GetMarketList */
async function getMarketList() {
  const { result, soap: xml } = await callOperation('GetMarketList', {});
  return { data: toArray(result.market), soap: xml };
}

/** SOAP operation: GetMarketPrice */
async function getMarketPrice(cropName, market) {
  const args = { cropName };
  if (market) args.market = market;

  const { result, soap: xml } = await callOperation('GetMarketPrice', args);
  return {
    data: {
      cropName: result.cropName,
      unit: result.unit,
      count: Number(result.count),
      prices: toArray(result.Price).map((p) => ({
        market: p.market,
        minPrice: Number(p.minPrice),
        maxPrice: Number(p.maxPrice),
        avgPrice: Number(p.avgPrice),
        weeklyChange: Number(p.weeklyChange),
        priceDate: p.priceDate,
      })),
    },
    soap: xml,
  };
}

/** SOAP operation: CheckFairPrice */
async function checkFairPrice(cropName, offeredPrice) {
  const { result, soap: xml } = await callOperation('CheckFairPrice', { cropName, offeredPrice });
  return {
    data: {
      cropName: result.cropName,
      offeredPrice: Number(result.offeredPrice),
      minPrice: Number(result.minPrice),
      maxPrice: Number(result.maxPrice),
      avgPrice: Number(result.avgPrice),
      verdict: result.verdict,
      message: result.message,
    },
    soap: xml,
  };
}

/** SOAP operation: GetPriceHistory */
async function getPriceHistory(cropName, { market, days } = {}) {
  const args = { cropName };
  if (market) args.market = market;
  if (days) args.days = days;

  const { result, soap: xml } = await callOperation('GetPriceHistory', args);
  return {
    data: {
      cropName: result.cropName,
      market: result.market,
      days: Number(result.days),
      changePercent: Number(result.changePercent),
      points: toArray(result.Point).map((p) => ({
        date: p.date,
        avgPrice: Number(p.avgPrice),
        minPrice: Number(p.minPrice),
        maxPrice: Number(p.maxPrice),
      })),
    },
    soap: xml,
  };
}

/** SOAP operation: UpdateMarketPrice (PROTECTED - sends WS-Security header) */
async function updateMarketPrice({ cropName, market, minPrice, maxPrice, priceDate }) {
  const args = { cropName, market, minPrice, maxPrice };
  if (priceDate) args.priceDate = priceDate;

  const { result, soap: xml } = await callOperation('UpdateMarketPrice', args, { secure: true });
  return {
    data: {
      status: result.status,
      cropName: result.cropName,
      market: result.market,
      minPrice: Number(result.minPrice),
      maxPrice: Number(result.maxPrice),
      avgPrice: Number(result.avgPrice),
      priceDate: result.priceDate,
      publishedBy: result.publishedBy,
    },
    soap: xml,
  };
}

module.exports = {
  getCropList,
  getMarketList,
  getMarketPrice,
  checkFairPrice,
  getPriceHistory,
  updateMarketPrice,
};
