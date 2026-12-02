import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Alert from '../components/Alert';
import LineChart from '../components/LineChart';
import BarChart from '../components/BarChart';
import Stars from '../components/Stars';
import { rs } from '../utils/format';

const STATUS_ORDER = ['pending', 'accepted', 'completed', 'rejected', 'cancelled'];

function CardValue({ card }) {
  if (card.format === 'money') return rs(card.value);
  if (card.format === 'rating') return <><b>{card.value || '–'}</b> <Stars value={card.value} size=".9rem" /></>;
  return Number(card.value).toLocaleString('en-LK');
}

/** GET /api/stats/me - the server returns different statistics for farmer, buyer and admin. */
export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  const load = () => api.get('/stats/me').then(({ data }) => setStats(data.data)).catch((err) => setError(errorMessage(err)));

  useEffect(() => {
    load();
    // Refresh when a live notification (SSE) arrives, e.g. a new order
    window.addEventListener('notification', load);
    return () => window.removeEventListener('notification', load);
  }, []);

  if (!stats) return <><h2>Dashboard</h2><Alert onClose={() => setError('')}>{error}</Alert>{!error && <p className="muted">Loading…</p>}</>;

  const totalOrders = Object.values(stats.ordersByStatus).reduce((a, b) => a + b, 0);
  const isBuyer = stats.role === 'buyer';

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>Welcome back, {user.fullName.split(' ')[0]} 👋</h2>
          <p className="muted">Your {stats.role} dashboard · updates live when new orders arrive</p>
        </div>
        <div className="row">
          {stats.role === 'farmer' && <Link to="/my-listings" className="btn">+ New listing</Link>}
          {isBuyer && <Link to="/" className="btn">Browse produce</Link>}
          {stats.role === 'admin' && <Link to="/admin" className="btn">Publish prices</Link>}
          <Link to="/orders" className="btn btn-light">Orders</Link>
        </div>
      </div>

      <div className="stat-grid">
        {stats.cards.map((c) => (
          <div key={c.key} className="card stat">
            <small className="muted">{c.label}</small>
            <div className="stat-value"><CardValue card={c} /></div>
          </div>
        ))}
      </div>

      <div className="detail-grid">
        <div className="card">
          <h3>{stats.series.label} · last 30 days</h3>
          <LineChart
            points={stats.series.points.map((p) => ({ label: p.date.slice(5), value: p.amount }))}
            format={(v) => `Rs.${Math.round(v).toLocaleString('en-LK')}`}
          />
        </div>

        <div className="card">
          <h3>Orders by status</h3>
          {totalOrders === 0 ? <p className="muted">No orders yet.</p> : (
            <>
              <div className="stacked">
                {STATUS_ORDER.filter((s) => stats.ordersByStatus[s]).map((s) => (
                  <div key={s} className={`stacked-part status-pill ${s}`} style={{ flex: stats.ordersByStatus[s] }} title={`${s}: ${stats.ordersByStatus[s]}`} />
                ))}
              </div>
              <ul className="legend">
                {STATUS_ORDER.filter((s) => stats.ordersByStatus[s]).map((s) => (
                  <li key={s}><span className={`status-pill ${s}`}>{s}</span> {stats.ordersByStatus[s]}</li>
                ))}
              </ul>
            </>
          )}
          <h3 style={{ marginTop: '1.25rem' }}>{isBuyer ? 'Most bought crops (kg)' : 'Top crops by sales'}</h3>
          <BarChart items={stats.topCrops} format={(v) => (isBuyer ? `${v} kg` : rs(v))} />
        </div>
      </div>
    </div>
  );
}
