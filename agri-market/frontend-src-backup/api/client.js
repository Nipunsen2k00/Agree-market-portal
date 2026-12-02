/**
 * REST API client (axios).
 * Every request/response is also recorded so the "API Inspector" panel can show
 * the HTTP method, URL, status, JSON body and (for SOAP-backed calls) the XML.
 */
import axios from 'axios';

const api = axios.create({ baseURL: '/api', timeout: 15000 });

// ---- simple in-memory log store for the API Inspector ----
let logs = [];
const listeners = new Set();

export function subscribeApiLog(listener) {
  listeners.add(listener);
  listener(logs);
  return () => listeners.delete(listener);
}

export function clearApiLog() {
  logs = [];
  listeners.forEach((l) => l(logs));
}

function hidePasswords(data) {
  if (!data || typeof data !== 'object') return data;
  return 'password' in data ? { ...data, password: '******' } : data;
}

// Response headers worth showing in the inspector
const SHOWN_HEADERS = ['content-type', 'location', 'x-ratelimit-limit', 'x-ratelimit-remaining', 'retry-after', 'vary'];

function record(config, status, responseBody, headers = {}) {
  if (!config) return;
  let requestBody = config.data;
  try { requestBody = requestBody ? JSON.parse(requestBody) : undefined; } catch { /* not JSON */ }

  const entry = {
    id: `${Date.now()}-${Math.random()}`,
    method: (config.method || 'get').toUpperCase(),
    url: api.getUri(config),
    status,
    durationMs: Date.now() - (config.metadata?.start || Date.now()),
    requestBody: hidePasswords(requestBody),
    responseBody,
    responseHeaders: Object.fromEntries(SHOWN_HEADERS.filter((h) => headers[h]).map((h) => [h, headers[h]])),
    time: new Date().toLocaleTimeString(),
  };
  logs = [entry, ...logs].slice(0, 30);
  listeners.forEach((l) => l(logs));
}

// ---- interceptors ----
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  config.metadata = { start: Date.now() };
  return config;
});

api.interceptors.response.use(
  (response) => {
    record(response.config, response.status, response.data, response.headers);
    return response;
  },
  (error) => {
    const res = error.response;
    record(error.config, res ? res.status : 'NETWORK ERROR', res ? res.data : error.message, res ? res.headers : {});

    // Token expired -> log out
    if (res?.status === 401 && localStorage.getItem('token') && !error.config.url.includes('/auth/login')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.dispatchEvent(new Event('auth:logout'));
    }
    return Promise.reject(error);
  }
);

/** Turns an axios error into a readable message for the UI. */
export function errorMessage(err) {
  const data = err.response?.data;
  if (data?.details && Array.isArray(data.details)) {
    return data.details.map((d) => d.message).join(', ');
  }
  if (data?.message) return data.message;
  if (!err.response) return 'Cannot reach the server. Is the REST API running?';
  return err.message;
}

export default api;
