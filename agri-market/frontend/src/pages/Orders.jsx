import { useEffect, useState } from 'react';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Alert from '../components/Alert';
import Stars from '../components/Stars';
import { rs, date } from '../utils/format';

// Buttons shown for each role + order status
const ACTIONS = {
  farmer: { pending: ['accepted', 'rejected'], accepted: ['completed'] },
  buyer: { pending: ['cancelled'] },
  admin: {},
};
const LABELS = { accepted: 'Accept', rejected: 'Reject', completed: 'Mark completed', cancelled: 'Cancel order' };
const TABS = ['', 'pending', 'accepted', 'completed', 'rejected', 'cancelled'];

/** Inline form: POST /api/orders/:id/review */
function ReviewForm({ order, onDone }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (!rating) return setError('Choose 1 to 5 stars');
    try {
      await api.post(`/orders/${order.id}/review`, { rating, comment });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <form className="review-form" onSubmit={submit}>
      <Stars value={rating} onChange={setRating} size="1.3rem" />
      <input placeholder="Comment (optional)" value={comment} maxLength={500} onChange={(e) => setComment(e.target.value)} />
      <button className="btn btn-small">Submit</button>
      {error && <small className="down">{error}</small>}
    </form>
  );
}

export default function Orders() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reviewing, setReviewing] = useState(null);

  const load = () =>
    api.get('/orders', { params: status ? { status } : {} })
      .then(({ data }) => setOrders(data.data))
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
    window.addEventListener('notification', load); // live refresh (SSE)
    return () => window.removeEventListener('notification', load);
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  const changeStatus = async (order, next) => {
    try {
      await api.patch(`/orders/${order.id}/status`, { status: next }); // PATCH = partial update
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const isFarmer = user.role === 'farmer';
  const isAdmin = user.role === 'admin';
  const title = isAdmin ? 'All orders' : isFarmer ? 'Orders for my produce' : 'My orders';

  return (
    <div>
      <h2>{title}</h2>
      <Alert onClose={() => setError('')}>{error}</Alert>

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t || 'all'} className={status === t ? 'active' : ''} onClick={() => setStatus(t)}>{t || 'all'}</button>
        ))}
      </div>

      <div className="card">
        {loading ? <p className="muted">Loading…</p> : (
          <table className="table">
            <thead>
              <tr>
                <th>#</th><th>Item</th><th>Qty</th><th>Total</th>
                {(isFarmer || isAdmin) && <th>Buyer</th>}
                {!isFarmer && <th>Farmer</th>}
                <th>Delivery</th><th>Status</th><th>Date</th><th></th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 && <tr><td colSpan="10" className="muted">No orders.</td></tr>}
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>{o.id}</td>
                  <td>{o.listing.title}<br /><small className="muted">{o.listing.cropName}</small></td>
                  <td>{o.quantity} {o.listing.unit}</td>
                  <td>{rs(o.totalPrice)}</td>
                  {(isFarmer || isAdmin) && <td>{o.buyer.name}<br /><small className="muted">{o.buyer.phone}</small></td>}
                  {!isFarmer && <td>{o.farmer.name}<br /><small className="muted">{o.farmer.phone}</small></td>}
                  <td>{o.deliveryAddress}</td>
                  <td>
                    <span className={`status-pill ${o.status}`}>{o.status}</span>
                    {o.review && <div><Stars value={o.review.rating} size=".8rem" /></div>}
                  </td>
                  <td><small>{date(o.createdAt)}</small></td>
                  <td className="actions">
                    {(ACTIONS[user.role]?.[o.status] || []).map((s) => (
                      <button
                        key={s}
                        className={`btn btn-small ${s === 'rejected' || s === 'cancelled' ? 'btn-danger' : ''}`}
                        onClick={() => changeStatus(o, s)}
                      >
                        {LABELS[s]}
                      </button>
                    ))}
                    {user.role === 'buyer' && o.status === 'completed' && !o.review && (
                      reviewing === o.id
                        ? <ReviewForm order={o} onDone={() => { setReviewing(null); load(); }} />
                        : <button className="btn btn-small" onClick={() => setReviewing(o.id)}>⭐ Rate farmer</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
