import { useEffect, useState } from 'react';
import api, { errorMessage } from '../api/client';
import useLookups from '../hooks/useLookups';
import Alert from '../components/Alert';
import SoapXmlViewer from '../components/SoapXmlViewer';
import { rs, date } from '../utils/format';

/**
 * Admin console.
 * Publishing a price: Browser --REST POST /api/admin/market-prices--> Express
 *   --SOAP UpdateMarketPrice + WS-Security UsernameToken header--> SOAP service --> PostgreSQL
 */
export default function Admin() {
  const { crops } = useLookups();
  const [markets, setMarkets] = useState([]);
  const [form, setForm] = useState({ cropName: '', market: '', minPrice: '', maxPrice: '', priceDate: '' });
  const [result, setResult] = useState(null);
  const [soap, setSoap] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [users, setUsers] = useState([]);
  const [role, setRole] = useState('');

  useEffect(() => {
    api.get('/market/markets').then(({ data }) => setMarkets(data.data)).catch(() => {});
  }, []);

  useEffect(() => {
    api.get('/admin/users', { params: role ? { role } : {} }).then(({ data }) => setUsers(data.data)).catch((err) => setError(errorMessage(err)));
  }, [role]);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const publish = async (e) => {
    e.preventDefault();
    const min = Number(form.minPrice);
    const max = Number(form.maxPrice);
    if (!form.cropName || !form.market) return setError('Choose a crop and a market');
    if (!(min > 0) || !(max > 0)) return setError('Prices must be greater than 0');
    if (max < min) return setError('Max price must be greater than or equal to min price');

    setSaving(true);
    setError('');
    setResult(null);
    try {
      const body = { cropName: form.cropName, market: form.market, minPrice: min, maxPrice: max };
      if (form.priceDate) body.priceDate = form.priceDate;
      const { data, status } = await api.post('/admin/market-prices?debug=true', body);
      setResult({ ...data.data, httpStatus: status });
      setSoap(data.soap);
    } catch (err) {
      setError(errorMessage(err));
      setSoap(err.response?.data?.details?.soap || null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <h2>Admin console</h2>
      <Alert onClose={() => setError('')}>{error}</Alert>

      <div className="card">
        <h3>📢 Publish wholesale market price</h3>
        <p className="muted">
          Calls the <b>protected</b> SOAP operation <code>UpdateMarketPrice</code>. The REST API adds a
          <b> WS-Security UsernameToken</b> to the SOAP <code>&lt;Header&gt;</code>. Without it the SOAP service returns an
          <code>AUTH_REQUIRED</code> fault.
        </p>
        <form className="form form-grid" onSubmit={publish}>
          <label>Crop
            <select name="cropName" value={form.cropName} onChange={onChange}>
              <option value="">-- select --</option>
              {crops.map((c) => <option key={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label>Market
            <input name="market" list="markets" value={form.market} onChange={onChange} placeholder="e.g. Dambulla" />
            <datalist id="markets">{markets.map((m) => <option key={m} value={m} />)}</datalist>
          </label>
          <label>Min price (Rs./kg)<input name="minPrice" type="number" min="0.01" step="0.01" value={form.minPrice} onChange={onChange} /></label>
          <label>Max price (Rs./kg)<input name="maxPrice" type="number" min="0.01" step="0.01" value={form.maxPrice} onChange={onChange} /></label>
          <label>Date (optional, default today)<input name="priceDate" type="date" value={form.priceDate} onChange={onChange} /></label>
          <div className="row span-2">
            <button className="btn" disabled={saving}>{saving ? 'Publishing…' : 'Publish via SOAP'}</button>
          </div>
        </form>

        {result && (
          <Alert type="success" onClose={() => setResult(null)}>
            <b>{result.status}</b> (HTTP {result.httpStatus}) · {result.cropName} @ {result.market} on {result.priceDate}:
            {' '}{rs(result.minPrice)} – {rs(result.maxPrice)}, avg {rs(result.avgPrice)} · published by <code>{result.publishedBy}</code>
          </Alert>
        )}
        {soap && <SoapXmlViewer soap={soap} />}
      </div>

      <div className="card">
        <div className="page-head">
          <h3>👥 Users</h3>
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">All roles</option>
            <option value="farmer">Farmers</option>
            <option value="buyer">Buyers</option>
            <option value="admin">Admins</option>
          </select>
        </div>
        <table className="table">
          <thead><tr><th>#</th><th>Name</th><th>Email</th><th>Role</th><th>District</th><th>Listings</th><th>Orders</th><th>Joined</th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.id}</td><td>{u.fullName}</td><td>{u.email}</td>
                <td><span className="badge">{u.role}</span></td>
                <td>{u.district || '–'}</td><td>{u.listings}</td><td>{u.orders}</td>
                <td><small>{date(u.createdAt)}</small></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
