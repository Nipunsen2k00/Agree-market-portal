import { useEffect, useState } from 'react';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import useLookups from '../hooks/useLookups';
import Alert from '../components/Alert';
import PriceVerdict from '../components/PriceVerdict';
import { rs } from '../utils/format';

const UNITS = ['kg', 'g', 'unit', 'bunch'];

function validateListing(f) {
  if (!f.cropId) return 'Select a crop';
  if (f.title.trim().length < 3) return 'Title must be at least 3 characters';
  if (!(Number(f.quantity) > 0)) return 'Quantity must be greater than 0';
  if (!(Number(f.pricePerUnit) > 0)) return 'Price must be greater than 0';
  if (!f.district) return 'Select a district';
  return '';
}

export default function MyListings() {
  const { user } = useAuth();
  const { crops, districts } = useLookups();
  const empty = { cropId: '', title: '', description: '', quantity: '', unit: 'kg', pricePerUnit: '', district: user?.district || '' };

  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState(null);
  const [listings, setListings] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [priceCheck, setPriceCheck] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = () =>
    api.get('/listings/mine').then(({ data }) => setListings(data.data)).catch((err) => setError(errorMessage(err)));

  useEffect(() => { load(); }, []);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const reset = () => { setForm(empty); setEditingId(null); };

  const onSubmit = async (e) => {
    e.preventDefault();
    const problem = validateListing(form);
    if (problem) return setError(problem);

    setSaving(true);
    setError('');
    setSuccess('');
    setPriceCheck(null);
    const body = {
      ...form,
      cropId: Number(form.cropId),
      quantity: Number(form.quantity),
      pricePerUnit: Number(form.pricePerUnit),
    };
    try {
      const { data } = editingId
        ? await api.put(`/listings/${editingId}`, body)   // UPDATE
        : await api.post('/listings', body);              // CREATE
      setSuccess(editingId ? 'Listing updated.' : 'Listing created.');
      setPriceCheck(data.priceCheck || null);
      reset();
      load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (l) => {
    setEditingId(l.id);
    setForm({
      cropId: String(l.crop.id), title: l.title, description: l.description || '',
      quantity: String(l.quantity), unit: l.unit, pricePerUnit: String(l.pricePerUnit), district: l.district,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const remove = async (l) => {
    if (!window.confirm(`Delete "${l.title}"?`)) return;
    try {
      await api.delete(`/listings/${l.id}`);   // DELETE -> 204 No Content
      setSuccess('Listing deleted.');
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div>
      <h2>My Listings</h2>
      <Alert onClose={() => setError('')}>{error}</Alert>
      <Alert type="success" onClose={() => setSuccess('')}>{success}</Alert>
      <PriceVerdict check={priceCheck} />

      <div className="card">
        <h3>{editingId ? `Edit listing #${editingId}` : 'Add new listing'}</h3>
        <form className="form form-grid" onSubmit={onSubmit}>
          <label>Crop
            <select name="cropId" value={form.cropId} onChange={onChange} disabled={!!editingId}>
              <option value="">-- select --</option>
              {crops.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label>Title<input name="title" value={form.title} onChange={onChange} /></label>
          <label>Quantity<input name="quantity" type="number" min="0" step="0.01" value={form.quantity} onChange={onChange} /></label>
          <label>Unit
            <select name="unit" value={form.unit} onChange={onChange}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select>
          </label>
          <label>Price per unit (Rs.)<input name="pricePerUnit" type="number" min="0.01" step="0.01" value={form.pricePerUnit} onChange={onChange} /></label>
          <label>District
            <select name="district" value={form.district} onChange={onChange}>
              <option value="">-- select --</option>
              {districts.map((d) => <option key={d}>{d}</option>)}
            </select>
          </label>
          <label className="span-2">Description<textarea name="description" rows="2" value={form.description} onChange={onChange} /></label>
          <div className="row span-2">
            <button className="btn" disabled={saving}>{saving ? 'Saving…' : editingId ? 'Update listing' : 'Create listing'}</button>
            {editingId && <button type="button" className="btn btn-light" onClick={reset}>Cancel edit</button>}
          </div>
        </form>
        <p className="muted">When you save, the price is checked against market prices by the SOAP service.</p>
      </div>

      <div className="card">
        <table className="table">
          <thead><tr><th>Title</th><th>Crop</th><th>Qty</th><th>Price</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {listings.length === 0 && <tr><td colSpan="6" className="muted">No listings yet.</td></tr>}
            {listings.map((l) => (
              <tr key={l.id}>
                <td>{l.title}</td>
                <td>{l.crop.name}</td>
                <td>{l.quantity} {l.unit}</td>
                <td>{rs(l.pricePerUnit)}</td>
                <td><span className={`status-pill ${l.status}`}>{l.status}</span></td>
                <td className="actions">
                  <button className="btn btn-small btn-light" onClick={() => startEdit(l)}>Edit</button>
                  <button className="btn btn-small btn-danger" onClick={() => remove(l)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
