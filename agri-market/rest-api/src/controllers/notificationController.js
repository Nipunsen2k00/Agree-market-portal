const db = require('../config/db');
const ApiError = require('../utils/ApiError');
const { addStream, send, toNotification } = require('../services/notificationService');

// GET /api/notifications?unread=true
async function list(req, res) {
  const unreadOnly = req.query.unread === 'true';
  const { rows } = await db.query(
    `SELECT * FROM notifications
     WHERE user_id = $1 ${unreadOnly ? 'AND is_read = FALSE' : ''}
     ORDER BY created_at DESC LIMIT 30`,
    [req.user.id]
  );
  const unread = await db.query('SELECT COUNT(*) AS n FROM notifications WHERE user_id = $1 AND is_read = FALSE', [req.user.id]);
  res.json({ success: true, unreadCount: unread.rows[0].n, data: rows.map(toNotification) });
}

// PATCH /api/notifications/:id/read
async function markRead(req, res) {
  const { rows } = await db.query(
    'UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2 RETURNING *',
    [req.params.id, req.user.id]
  );
  if (!rows.length) throw ApiError.notFound(`Notification ${req.params.id} not found`);
  res.json({ success: true, data: toNotification(rows[0]) });
}

// PATCH /api/notifications/read-all
async function markAllRead(req, res) {
  const { rowCount } = await db.query(
    'UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE',
    [req.user.id]
  );
  res.json({ success: true, updated: rowCount });
}

// GET /api/notifications/stream?token=...   (Server-Sent Events)
function stream(req, res) {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  res.write('retry: 5000\n\n'); // browser reconnects after 5 s if the connection drops

  const cleanup = addStream(req.user.id, res);
  send(res, 'connected', { userId: req.user.id, time: new Date().toISOString() });

  // Comment line every 25 s keeps proxies from closing an idle connection
  const ping = setInterval(() => res.write(`: ping ${Date.now()}\n\n`), 25000);

  req.on('close', () => {
    clearInterval(ping);
    cleanup();
  });
}

module.exports = { list, markRead, markAllRead, stream };
