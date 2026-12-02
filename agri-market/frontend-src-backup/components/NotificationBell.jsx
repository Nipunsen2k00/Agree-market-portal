import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { date } from '../utils/format';

/**
 * Notification bell.
 * - Loads saved notifications with REST:   GET /api/notifications
 * - Receives new ones LIVE with Server-Sent Events:
 *     new EventSource('/api/notifications/stream?token=...')
 *   The server pushes "event: notification" messages; no polling needed.
 */
export default function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [live, setLive] = useState(false);
  const [toast, setToast] = useState(null);
  const boxRef = useRef(null);

  useEffect(() => {
    if (!user) return undefined;
    api.get('/notifications').then(({ data }) => { setItems(data.data); setUnread(data.unreadCount); }).catch(() => {});

    const token = localStorage.getItem('token');
    const source = new EventSource(`/api/notifications/stream?token=${encodeURIComponent(token)}`);
    source.addEventListener('connected', () => setLive(true));
    source.addEventListener('notification', (e) => {
      const n = JSON.parse(e.data);
      setItems((list) => [n, ...list].slice(0, 30));
      setUnread((u) => u + 1);
      setToast(n);
      window.dispatchEvent(new CustomEvent('notification', { detail: n })); // pages can refresh themselves
    });
    source.onerror = () => setLive(false); // EventSource reconnects automatically

    return () => source.close();
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Hide the toast after 5 s
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  // Close the dropdown when clicking outside
  useEffect(() => {
    const onClick = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const openItem = async (n) => {
    if (!n.isRead) {
      await api.patch(`/notifications/${n.id}/read`).catch(() => {});
      setItems((list) => list.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
      setUnread((u) => Math.max(0, u - 1));
    }
    setOpen(false);
    if (n.link) navigate(n.link);
  };

  const readAll = async () => {
    await api.patch('/notifications/read-all').catch(() => {});
    setItems((list) => list.map((x) => ({ ...x, isRead: true })));
    setUnread(0);
  };

  if (!user) return null;

  return (
    <div className="bell" ref={boxRef}>
      <button className="bell-btn" onClick={() => setOpen(!open)} title={live ? 'Live (Server-Sent Events connected)' : 'Connecting…'}>
        🔔{unread > 0 && <span className="bell-count">{unread}</span>}
        <span className={`live-dot ${live ? 'on' : ''}`} />
      </button>

      {open && (
        <div className="bell-menu">
          <div className="bell-head">
            <b>Notifications</b>
            <small className="muted">{live ? '● live via SSE' : 'offline'}</small>
            {unread > 0 && <button className="link-btn" onClick={readAll}>Mark all read</button>}
          </div>
          {items.length === 0 && <p className="muted bell-empty">Nothing yet.</p>}
          {items.map((n) => (
            <button key={n.id} className={`bell-item ${n.isRead ? '' : 'unread'}`} onClick={() => openItem(n)}>
              <b>{n.title}</b>
              <span>{n.message}</span>
              <small className="muted">{date(n.createdAt)}</small>
            </button>
          ))}
        </div>
      )}

      {toast && (
        <div className="toast" onClick={() => openItem(toast)}>
          <b>🔔 {toast.title}</b>
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
