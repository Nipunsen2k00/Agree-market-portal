import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import useLookups from '../hooks/useLookups';
import Alert from '../components/Alert';
import OrderForm from '../components/OrderForm';
import Stars from '../components/Stars';
import { rs } from '../utils/format';

const SORTS = [
  ['newest', 'Newest first'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
  ['quantity_desc', 'Most stock'],
  ['rating_desc', 'Best rated farmers'],
];

export default function Marketplace() {
  const { user } = useAuth();
  const { crops, districts } = useLookups();
  const [filters, setFilters] = useState({ search: '', cropId: '', district: '', sort: 'newest' });
  const [page, setPage] = useState(1);
  const [listings, setListings] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [ordering, setOrdering] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)), page, limit: 9 };
      const { data } = await api.get('/listings', { params });
      setListings(data.data);
      setPagination(data.pagination);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    const t = setTimeout(load, 300); // small delay while typing in search
    return () => clearTimeout(t);
  }, [load]);

  const onFilter = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
    setPage(1);
  };

  return (
    <div>
      <section className="hero">
        <h1>Fresh produce, straight from Sri Lankan farmers</h1>
        <p>Farmers list their harvest, buyers order directly, and every price is checked against wholesale markets by our SOAP service.</p>
        <div className="hero-tags">
          <span>REST + JSON/XML</span><span>SOAP + WSDL</span><span>WS-Security</span><span>Service discovery</span><span>Server-Sent Events</span>
        </div>
      </section>

      <div className="filters card">
        <input name="search" placeholder="Search crops or titles…" value={filters.search} onChange={onFilter} />
        <select name="cropId" value={filters.cropId} onChange={onFilter}>
          <option value="">All crops</option>
          {crops.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select name="district" value={filters.district} onChange={onFilter}>
          <option value="">All districts</option>
          {districts.map((d) => <option key={d}>{d}</option>)}
        </select>
        <select name="sort" value={filters.sort} onChange={onFilter}>
          {SORTS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </select>
      </div>

      <Alert onClose={() => setError('')}>{error}</Alert>
      <Alert type="success" onClose={() => setSuccess('')}>
        {success && <>{success} <Link to="/orders">View my orders</Link></>}
      </Alert>

      {loading ? (
        <div className="grid">{[1, 2, 3].map((n) => <div key={n} className="card skeleton" />)}</div>
      ) : listings.length === 0 ? (
        <p className="muted">No listings match your filters.</p>
      ) : (
        <div className="grid">
          {listings.map((l) => (
            <article key={l.id} className="card listing">
              <span className="tag">{l.crop.category}</span>
              <h3><Link to={`/listings/${l.id}`} className="plain-link">{l.title}</Link></h3>
              <p className="muted">{l.crop.name} · 📍 {l.district}</p>
              {l.description && <p>{l.description}</p>}
              <p className="price">{rs(l.pricePerUnit)} <small>/ {l.unit}</small></p>
              <p className="muted">Available: {l.quantity} {l.unit}</p>
              <p className="muted">👨‍🌾 {l.farmer.name} <Stars value={l.farmer.rating} count={l.farmer.reviewCount} size=".85rem" /></p>

              <div className="row">
                <Link to={`/listings/${l.id}`} className="btn btn-light">Details & market insights →</Link>
                {user?.role === 'buyer' && ordering !== l.id && (
                  <button className="btn" onClick={() => setOrdering(l.id)}>Order</button>
                )}
                {!user && <Link to="/login" className="btn btn-light">Login to order</Link>}
              </div>

              {user?.role === 'buyer' && ordering === l.id && (
                <OrderForm
                  listing={l}
                  onCancel={() => setOrdering(null)}
                  onDone={(msg) => { setOrdering(null); setSuccess(msg); load(); }}
                />
              )}
            </article>
          ))}
        </div>
      )}

      {pagination && pagination.totalPages > 1 && (
        <div className="pagination">
          <button className="btn btn-light btn-small" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Prev</button>
          <span className="muted">Page {pagination.page} of {pagination.totalPages} · {pagination.total} listings</span>
          <button className="btn btn-light btn-small" disabled={page >= pagination.totalPages} onClick={() => setPage(page + 1)}>Next →</button>
        </div>
      )}
    </div>
  );
}
