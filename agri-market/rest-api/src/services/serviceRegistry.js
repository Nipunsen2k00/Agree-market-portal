/**
 * SERVICE REGISTRY (service discovery).
 *
 * A small in-memory registry, like a mini Eureka / Consul / UDDI:
 *   - services REGISTER themselves:   POST   /api/registry/services
 *   - they send HEARTBEATS by registering again every 15 s
 *   - clients DISCOVER them:          GET    /api/registry/services/:name
 *   - services DEREGISTER on exit:    DELETE /api/registry/services/:name
 * A service with no heartbeat for 45 s is reported as DOWN.
 *
 * The SOAP client (marketPriceSoapClient.js) looks up the WSDL address here,
 * so the REST API does not need the SOAP address hard-coded.
 */
const axios = require('axios');
const db = require('../config/db');
const { port } = require('../config/env');

const HEARTBEAT_TIMEOUT_MS = 45 * 1000;
const services = new Map();

// Services that do not register themselves (this API and the external weather API)
const STATIC_SERVICES = [
  {
    name: 'AgriMarketRestApi',
    type: 'REST',
    version: '2.0',
    description: 'This REST API (Express, JSON / XML)',
    endpoint: `http://localhost:${port}/api`,
    docs: `http://localhost:${port}/api/docs`,
    health: `http://localhost:${port}/api/health`,
    operations: ['auth', 'listings', 'orders', 'market', 'weather', 'notifications', 'stats', 'admin', 'registry'],
    static: true,
  },
  {
    name: 'OpenMeteoWeather',
    type: 'REST (external)',
    version: '1',
    description: 'Third-party weather forecast API (open-meteo.com)',
    endpoint: 'https://api.open-meteo.com/v1/forecast',
    health: 'https://api.open-meteo.com/v1/forecast?latitude=6.93&longitude=79.86&current=temperature_2m',
    operations: ['forecast'],
    static: true,
  },
];

function withStatus(svc) {
  if (svc.static) return { ...svc, status: 'UP' };
  const age = Date.now() - svc.lastHeartbeat;
  return {
    ...svc,
    status: age <= HEARTBEAT_TIMEOUT_MS ? 'UP' : 'DOWN',
    secondsSinceHeartbeat: Math.round(age / 1000),
    registeredAt: new Date(svc.registeredAt).toISOString(),
    lastHeartbeat: new Date(svc.lastHeartbeat).toISOString(),
  };
}

/** Register (or heartbeat) a service. Returns true if it was new. */
function register(info) {
  const existing = services.get(info.name);
  const now = Date.now();
  services.set(info.name, {
    ...info,
    registeredAt: existing ? existing.registeredAt : now,
    lastHeartbeat: now,
    heartbeats: existing ? existing.heartbeats + 1 : 1,
  });
  return !existing;
}

function deregister(name) {
  return services.delete(name);
}

function list() {
  return [...STATIC_SERVICES, ...services.values()].map(withStatus);
}

/** Discover one service. Returns null if unknown or DOWN. */
function find(name) {
  const svc = services.get(name) || STATIC_SERVICES.find((s) => s.name === name);
  if (!svc) return null;
  const withS = withStatus(svc);
  return withS.status === 'UP' ? withS : null;
}

/** Calls every service's health URL and measures latency (used by the System Status page). */
async function checkAll() {
  const all = list();
  return Promise.all(
    all.map(async (svc) => {
      const started = Date.now();
      try {
        if (svc.name === 'AgriMarketRestApi') {
          await db.query('SELECT 1');
        } else if (svc.health) {
          await axios.get(svc.health, { timeout: 5000 });
        }
        return { ...svc, live: 'UP', latencyMs: Date.now() - started };
      } catch (err) {
        return { ...svc, live: 'DOWN', latencyMs: Date.now() - started, error: err.message };
      }
    })
  );
}

module.exports = { register, deregister, list, find, checkAll };
