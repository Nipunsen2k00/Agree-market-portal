/**
 * NOTIFICATIONS + SERVER-SENT EVENTS (SSE).
 *
 * notify() saves a notification in the database AND pushes it immediately to
 * every open browser tab of that user over an SSE stream.
 *
 * SSE = one long-lived HTTP response (Content-Type: text/event-stream) that the
 * server keeps writing to:
 *     event: notification
 *     data: {"id":5,"title":"New order",...}
 *
 * It is one-way (server -> browser), uses plain HTTP and reconnects automatically,
 * which is all we need for live notifications.
 */
const db = require('../config/db');

const streams = new Map(); // userId -> Set<res>

const toNotification = (r) => ({
  id: r.id,
  type: r.type,
  title: r.title,
  message: r.message,
  link: r.link,
  isRead: r.is_read,
  createdAt: r.created_at,
});

function send(res, event, data) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

/** Registers an SSE connection for a user. Returns a cleanup function. */
function addStream(userId, res) {
  if (!streams.has(userId)) streams.set(userId, new Set());
  streams.get(userId).add(res);
  return () => {
    const set = streams.get(userId);
    if (!set) return;
    set.delete(res);
    if (!set.size) streams.delete(userId);
  };
}

function connectedUsers() {
  let connections = 0;
  streams.forEach((set) => { connections += set.size; });
  return { users: streams.size, connections };
}

/**
 * Creates a notification and pushes it live.
 * Never throws: a failed notification must not break the order flow.
 */
async function notify(userId, { type, title, message, link = null }, client = db) {
  try {
    const { rows } = await client.query(
      `INSERT INTO notifications (user_id, type, title, message, link)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [userId, type, title, message, link]
    );
    const notification = toNotification(rows[0]);
    (streams.get(userId) || []).forEach((res) => send(res, 'notification', notification));
    return notification;
  } catch (err) {
    console.error('Notification failed:', err.message);
    return null;
  }
}

/** Notify every admin (e.g. new user registered). */
async function notifyAdmins(payload) {
  try {
    const { rows } = await db.query("SELECT id FROM users WHERE role = 'admin'");
    await Promise.all(rows.map((r) => notify(r.id, payload)));
  } catch (err) {
    console.error('Admin notification failed:', err.message);
  }
}

module.exports = { notify, notifyAdmins, addStream, send, toNotification, connectedUsers };
