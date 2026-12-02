/**
 * SERVICE DISCOVERY - registry client.
 *
 * On startup this service REGISTERS itself with the service registry that runs
 * inside the REST API (POST /api/registry/services). It then sends a HEARTBEAT
 * (re-registers) every 15 s. If the heartbeats stop, the registry marks the
 * service DOWN. On shutdown it DEREGISTERS (DELETE).
 *
 * The REST API then DISCOVERS the WSDL address from the registry instead of
 * having it hard-coded.
 */
const REGISTRY_URL = process.env.REGISTRY_URL || 'http://localhost:4000/api/registry/services';
const REGISTRY_KEY = process.env.REGISTRY_KEY || 'dev-registry-key';
const HEARTBEAT_MS = 15 * 1000;

let timer = null;
let registeredName = null;
let lastOk = null;

async function register(info) {
  try {
    const res = await fetch(REGISTRY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Registry-Key': REGISTRY_KEY },
      body: JSON.stringify(info),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (lastOk !== true) console.log(`Registered "${info.name}" with service registry at ${REGISTRY_URL}`);
    lastOk = true;
  } catch (err) {
    if (lastOk !== false) console.warn(`Service registry not reachable (${err.message}). Will retry every 15 s.`);
    lastOk = false;
  }
}

function start(info) {
  registeredName = info.name;
  register(info);
  // First retry sooner, because the REST API may still be starting
  setTimeout(() => register(info), 3000).unref();
  timer = setInterval(() => register(info), HEARTBEAT_MS);
  timer.unref();
}

async function stop() {
  if (timer) clearInterval(timer);
  if (!registeredName) return;
  try {
    await fetch(`${REGISTRY_URL}/${encodeURIComponent(registeredName)}`, {
      method: 'DELETE',
      headers: { 'X-Registry-Key': REGISTRY_KEY },
      signal: AbortSignal.timeout(1000),
    });
    console.log(`Deregistered "${registeredName}" from the service registry`);
  } catch {
    /* registry already down - nothing to do */
  }
}

module.exports = { start, stop };
