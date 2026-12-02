import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Alert from '../components/Alert';
import OrderForm from '../components/OrderForm';
import PriceVerdict from '../components/PriceVerdict';
import LineChart from '../components/LineChart';
import Stars from '../components/Stars';
import { rs, date } from '../utils/format';

/**
 * Listing page powered by ONE REST call: GET /api/listings/:id/insights
 * The REST API composes 4 services in parallel (SOAP x2, Open-Meteo, PostgreSQL)
 * and returns a "composition" trace that is shown at the bottom of the page.
 */
export default function ListingDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [composition, setComposition] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api.get(`/listings/${id}/insights`)
      .then(({ data: res }) => { setData(res.data); setComposition(res.composition); })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(load, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading && !data) return <p className="muted">Composing data from SOAP, weather and database services…</p>;
  if (!data) return <Alert>{error || 'Listing not found'}</Alert>;

  const { listing, priceCheck, priceHistory, weather, reviews } = data;
  const maxMs = composition ? Math.max(...composition.calls.map((c) => c.ms || 0), 1) : 1;

  return (
    <div>
      <p><Link to="/">← Back to marketplace</Link></p>
      <Alert onClose={() => setError('')}>{error}</Alert>
      <Alert type="success" onClose={() => setSuccess('')}>{success && <>{success} <Link to="/orders">View my orders</Link></>}</Alert>

      <div className="detail-grid">
        <div className="card">
          <span className="tag">{listing.crop.category}</span>
          <h2>{listing.title}</h2>
          <p className="muted">{listing.crop.name} · 📍 {listing.district} · listed {date(listing.createdAt)}</p>
          {listing.description && <p>{listing.description}</p>}
          <p className="price">{rs(listing.pricePerUnit)} <small>/ {listing.unit}</small></p>
          <p>Available: <b>{listing.quantity} {listing.unit}</b> <span className={`status-pill ${listing.status}`}>{listing.status}</span></p>
          <p>👨‍🌾 <b>{listing.farmer.name}</b> · {listing.farmer.phone}</p>
          <Stars value={listing.farmer.rating} count={listing.farmer.reviewCount} />

          {user?.role === 'buyer' && listing.status === 'available' && (
            <OrderForm listing={listing} onDone={(msg) => { setSuccess(msg); load(); }} />
          )}
          {!user && <p><Link to="/login" className="btn">Login to order</Link></p>}
        </div>

        <div>
          <div className="card">
            <h3>💰 Is this a fair price?</h3>
            {priceCheck ? <PriceVerdict check={priceCheck} /> : <p className="muted">SOAP price service unavailable.</p>}
          </div>

          <div className="card">
            <h3>🌦️ Weather at the farm ({listing.district})</h3>
            {weather ? (
              <>
                <p><b>{Math.round(weather.current.temperature)}°C</b> · {weather.current.condition} · humidity {weather.current.humidity}%</p>
                <div className="mini-forecast">
                  {weather.forecast.slice(0, 5).map((d) => (
                    <div key={d.date}>
                      <small>{new Date(d.date).toLocaleDateString('en-LK', { weekday: 'short' })}</small>
                      <b>{Math.round(d.maxTemp)}°</b>
                      <small className="muted">{d.rainMm} mm</small>
                    </div>
                  ))}
                </div>
                <small className="muted">{weather.advice[0]}</small>
              </>
            ) : <p className="muted">Weather service unavailable.</p>}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="page-head">
          <h3>📈 {listing.crop.name} wholesale price, last 14 days</h3>
          {priceHistory && (
            <span className={priceHistory.changePercent >= 0 ? 'up' : 'down'}>
              {priceHistory.changePercent >= 0 ? '▲' : '▼'} {Math.abs(priceHistory.changePercent)}%
            </span>
          )}
        </div>
        {priceHistory
          ? <LineChart points={priceHistory.points.map((p) => ({ label: p.date, value: p.avgPrice }))} format={(v) => `Rs.${v}`} />
          : <p className="muted">Price history unavailable.</p>}
      </div>

      <div className="card">
        <h3>⭐ What buyers say about {listing.farmer.name}</h3>
        {reviews && reviews.length ? (
          <ul className="reviews">
            {reviews.map((r) => (
              <li key={`${r.buyerName}-${r.createdAt}`}>
                <Stars value={r.rating} size=".9rem" /> <b>{r.buyerName}</b> <small className="muted">{date(r.createdAt)}</small>
                {r.comment && <p>“{r.comment}”</p>}
              </li>
            ))}
          </ul>
        ) : <p className="muted">No reviews yet.</p>}
      </div>

      {composition && (
        <div className="card composition">
          <h3>🧩 Service composition</h3>
          <p className="muted">
            This page made <b>one</b> REST call: <code>GET /api/listings/{id}/insights</code>. The REST API called these services
            <b> in parallel</b> and merged the results in <b>{composition.totalMs} ms</b>:
          </p>
          {composition.calls.map((c) => (
            <div key={c.service} className="bar-row">
              <span className="bar-label"><span className={`method ${c.type.startsWith('SOAP') ? 'method-SOAP' : c.type === 'SQL' ? 'method-SQL' : 'method-GET'}`}>{c.type.split(' ')[0]}</span> {c.service}</span>
              <div className="bar-track"><div className={`bar-fill ${c.status === 'OK' ? '' : 'bar-bad'}`} style={{ width: `${((c.ms || 0) / maxMs) * 100}%` }} /></div>
              <span className="bar-value">{c.status === 'OK' ? `${c.ms} ms` : 'FAILED'}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
