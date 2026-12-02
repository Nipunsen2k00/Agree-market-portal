import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import useLookups from '../hooks/useLookups';
import Alert from '../components/Alert';
import ErrorState from '../components/ErrorState';
import OrderForm from '../components/OrderForm';
import Stars from '../components/Stars';
import { rs } from '../utils/format';
import { cropEmoji, categoryClass } from '../utils/cropVisual';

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
  const [errorDetail, setErrorDetail] = useState('');
  const [success, setSuccess] = useState('');
  const [ordering, setOrdering] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    setErrorDetail('');
    try {
      const params = { ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)), page, limit: 9 };
      const { data } = await api.get('/listings', { params });
      setListings(data.data);
      setPagination(data.pagination);
    } catch (err) {
      setError(errorMessage(err));
      setErrorDetail(`GET /api/listings → ${err.response?.status || 'no response'} ${err.response?.data?.message || err.message}`);
      setListings([]);
      setPagination(null);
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
        <div className="hero-inner">
          <div>
            <span className="hero-kicker"><i /> Live wholesale prices from Sri Lankan markets</span>
            <h1>Fresh harvest, <em>fair prices</em>, straight from the farm.</h1>
            <p>Buy vegetables, fruit and rice directly from local farmers. Every listing is checked against today's wholesale market prices, so you always know it's a fair deal.</p>
            <div className="hero-cta">
              <a href="#browse" className="btn btn-harvest">Browse produce</a>
              {!user && <Link to="/register" className="btn btn-ghost">Sell your harvest →</Link>}
              {user?.role === 'farmer' && <Link to="/my-listings" className="btn btn-ghost">+ List your harvest</Link>}
              {user && user.role !== 'farmer' && <Link to="/prices" className="btn btn-ghost">Today's market prices →</Link>}
            </div>
            <div className="hero-tags">
              <span>REST + JSON/XML</span><span>SOAP + WSDL</span><span>WS-Security</span><span>Service discovery</span><span>Server-Sent Events</span>
            </div>
          </div>
          <div className="hero-panel">
            <div className="hero-stat"><span className="ico">👨‍🌾</span><strong>Direct from farmers</strong><small>No middlemen, better margins</small></div>
            <div className="hero-stat"><span className="ico">⚖️</span><strong>Fair-price check</strong><small>Compared to wholesale rates</small></div>
            <div className="hero-stat"><span className="ico">🌦️</span><strong>Farm weather</strong><small>7-day forecast & advice</small></div>
            <div className="hero-stat"><span className="ico">🔔</span><strong>Live updates</strong><small>Instant order notifications</small></div>
          </div>
        </div>
      </section>

      <div className="section-head" id="browse">
        <div>
          <span className="eyebrow">Marketplace</span>
          <h2>Fresh produce available now</h2>
        </div>
        {pagination && <span className="muted">{pagination.total} listing{pagination.total === 1 ? '' : 's'}</span>}
      </div>

      <div className="filters card">
        <div className="search-input">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input name="search" placeholder="Search carrots, rice, bananas…" value={filters.search} onChange={onFilter} />
        </div>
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

      <Alert type="success" onClose={() => setSuccess('')}>
        {success && <>{success} <Link to="/orders">View my orders</Link></>}
      </Alert>

      {loading ? (
        <div className="grid">{[1, 2, 3, 4, 5, 6].map((n) => (
          <div key={n} className="card listing skeleton-card">
            <div className="sk sk-media" />
            <div className="listing-body">
              <div className="sk sk-line" style={{ width: '40%' }} />
              <div className="sk sk-line sk-title" style={{ width: '75%' }} />
              <div className="sk sk-line" style={{ width: '90%' }} />
              <div className="sk sk-line" style={{ width: '55%', marginTop: '1rem' }} />
            </div>
          </div>
        ))}</div>
      ) : error ? (
        <ErrorState
          title="We couldn't load the marketplace"
          message={error}
          detail={errorDetail}
          onRetry={load}
        />
      ) : listings.length === 0 ? (
        <div className="empty-state">
          <div className="ico">🧺</div>
          <h3>No produce matches your filters</h3>
          <p className="muted">Try a different crop or district, or clear your search.</p>
          <button className="btn btn-light" onClick={() => { setFilters({ search: '', cropId: '', district: '', sort: 'newest' }); setPage(1); }}>Clear filters</button>
        </div>
      ) : (
        <div className="grid">
          {listings.map((l) => (
            <article key={l.id} className="card listing">
              <Link to={`/listings/${l.id}`} className={`listing-media ${categoryClass(l.crop.category)}`} aria-label={l.title}>
                <span className="tag">{l.crop.category}</span>
                <span className="stock">{l.quantity} {l.unit} left</span>
                <span className="emoji" aria-hidden="true">{cropEmoji(l.crop)}</span>
              </Link>

              <div className="listing-body">
                <div className="listing-meta"><span>{l.crop.name}</span>·<span>📍 {l.district}</span></div>
                <h3><Link to={`/listings/${l.id}`} className="plain-link">{l.title}</Link></h3>
                {l.description && <p className="listing-desc">{l.description}</p>}

                <div className="listing-foot">
                  <div className="farmer-line">
                    <span className="avatar">{l.farmer.name?.[0]}</span>
                    <span>
                      <strong>{l.farmer.name}</strong><br />
                      <Stars value={l.farmer.rating} count={l.farmer.reviewCount} size=".78rem" />
                    </span>
                  </div>
                  <p className="price">{rs(l.pricePerUnit)} <small>/ {l.unit}</small></p>
                </div>

                <div className="row">
                  <Link to={`/listings/${l.id}`} className="btn btn-light">View details</Link>
                  {user?.role === 'buyer' && ordering !== l.id && (
                    <button className="btn" onClick={() => setOrdering(l.id)}>Order now</button>
                  )}
                  {!user && <Link to="/login" className="btn">Log in to order</Link>}
                </div>

                {user?.role === 'buyer' && ordering === l.id && (
                  <OrderForm
                    listing={l}
                    onCancel={() => setOrdering(null)}
                    onDone={(msg) => { setOrdering(null); setSuccess(msg); load(); }}
                  />
                )}
              </div>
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

      <section className="how">
        <div className="section-head center">
          <div>
            <span className="eyebrow">How it works</span>
            <h2>From the field to your table in three steps</h2>
          </div>
        </div>
        <div className="steps">
          <div className="step"><span className="step-num">1</span><div className="step-ico">🌱</div><h3>Farmers list their harvest</h3><p className="muted">Farmers post fresh produce with quantity and price. Our SOAP service checks it against wholesale market rates instantly.</p></div>
          <div className="step"><span className="step-num">2</span><div className="step-ico">🛒</div><h3>Buyers order directly</h3><p className="muted">Browse by crop or district, compare fair-price verdicts and 14-day price trends, then order in a couple of clicks.</p></div>
          <div className="step"><span className="step-num">3</span><div className="step-ico">🤝</div><h3>Track, complete & review</h3><p className="muted">Both sides get live notifications as orders are accepted and completed, and buyers rate farmers afterwards.</p></div>
        </div>
      </section>

      {!user && (
        <section className="cta-band">
          <div>
            <h2>Grow your farm business with Agri Market</h2>
            <p>Join free as a farmer to reach buyers across Sri Lanka, or as a buyer to source fresh produce at fair prices.</p>
          </div>
          <div className="row">
            <Link to="/register" className="btn btn-harvest">Create free account</Link>
            <Link to="/prices" className="btn btn-ghost">See market prices</Link>
          </div>
        </section>
      )}
    </div>
  );
}
