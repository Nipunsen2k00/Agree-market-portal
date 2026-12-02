/**
 * Simple fixed-window rate limiter (in memory, per IP).
 * Protects login/register from password guessing.
 *
 * Sends the standard headers:
 *   X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset
 * and when the limit is exceeded: 429 Too Many Requests + Retry-After.
 */
module.exports = function rateLimit({ windowMs = 5 * 60 * 1000, max = 20, name = 'default' } = {}) {
  const hits = new Map(); // ip -> { count, resetAt }

  // Remove old entries every minute so the map does not grow forever
  setInterval(() => {
    const now = Date.now();
    hits.forEach((v, k) => { if (v.resetAt <= now) hits.delete(k); });
  }, 60 * 1000).unref();

  return (req, res, next) => {
    const now = Date.now();
    const key = `${name}:${req.ip}`;
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;

    const remaining = Math.max(0, max - entry.count);
    const resetSeconds = Math.ceil((entry.resetAt - now) / 1000);
    res.set({
      'X-RateLimit-Limit': String(max),
      'X-RateLimit-Remaining': String(remaining),
      'X-RateLimit-Reset': String(resetSeconds),
    });

    if (entry.count > max) {
      res.set('Retry-After', String(resetSeconds));
      return res.status(429).json({
        success: false,
        message: `Too many requests. Try again in ${resetSeconds} seconds.`,
      });
    }
    return next();
  };
};
