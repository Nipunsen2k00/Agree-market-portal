import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../api/client';
import useLookups from '../hooks/useLookups';
import Alert from '../components/Alert';
import AuthLayout from '../components/AuthLayout';

const EMPTY = { fullName: '', email: '', password: '', role: 'buyer', phone: '', district: '' };

// Client-side validation (the server validates again)
function validateForm(f) {
  if (f.fullName.trim().length < 3) return 'Full name must be at least 3 characters';
  if (!/^\S+@\S+\.\S+$/.test(f.email)) return 'Enter a valid email';
  if (f.password.length < 6) return 'Password must be at least 6 characters';
  if (f.phone && !/^0\d{9}$/.test(f.phone)) return 'Phone must be 10 digits, e.g. 0771234567';
  return '';
}

export default function Register() {
  const { register } = useAuth();
  const { districts } = useLookups();
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    const problem = validateForm(form);
    if (problem) return setError(problem);
    setLoading(true);
    setError('');
    try {
      await register(form);
      navigate('/dashboard');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Join Sri Lanka's farm-to-buyer marketplace" subtitle="Free for farmers and buyers. Set up your account in under a minute.">
    <div className="card auth-card">
      <h2>Create your account</h2>
      <p className="muted">Choose how you'll use Agri Market.</p>
      <Alert onClose={() => setError('')}>{error}</Alert>
      <form onSubmit={onSubmit} className="form">
        <div className="role-switch">
          {['buyer', 'farmer'].map((r) => (
            <label key={r} className={form.role === r ? 'selected' : ''}>
              <input type="radio" name="role" value={r} checked={form.role === r} onChange={onChange} />
              {r === 'farmer' ? '👨‍🌾 I am a farmer' : '🛒 I am a buyer'}
            </label>
          ))}
        </div>
        <label>Full name<input name="fullName" value={form.fullName} onChange={onChange} required /></label>
        <label>Email<input name="email" type="email" value={form.email} onChange={onChange} required /></label>
        <label>Password<input name="password" type="password" value={form.password} onChange={onChange} required /></label>
        <label>Phone<input name="phone" placeholder="0771234567 (optional)" value={form.phone} onChange={onChange} /></label>
        <label>
          District
          <select name="district" value={form.district} onChange={onChange}>
            <option value="">-- select --</option>
            {districts.map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
        <button className="btn" disabled={loading}>{loading ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p style={{ marginTop: '1.25rem' }}>Already have an account? <Link to="/login">Log in</Link></p>
    </div>
    </AuthLayout>
  );
}
