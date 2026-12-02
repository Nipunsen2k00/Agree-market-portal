import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../api/client';
import Alert from '../components/Alert';
import AuthLayout from '../components/AuthLayout';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const doLogin = async (email, password) => {
    setLoading(true);
    setError('');
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!form.email || !form.password) return setError('Email and password are required');
    setLoading(true);
    setError('');
    try {
      await login(form.email, form.password);
      navigate('/dashboard');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Welcome back to the market" subtitle="Log in to manage your listings, orders and live notifications.">
      <div className="card auth-card">
        <h2>Log in</h2>
        <p className="muted">Good to see you again. Enter your details below.</p>
        <Alert onClose={() => setError('')}>{error}</Alert>
        <form onSubmit={onSubmit} className="form">
          <label>Email<input name="email" type="email" placeholder="you@example.com" autoComplete="email" value={form.email} onChange={onChange} required /></label>
          <label>Password<input name="password" type="password" placeholder="••••••••" autoComplete="current-password" value={form.password} onChange={onChange} required /></label>
          <button className="btn" disabled={loading}>{loading ? 'Logging in…' : 'Log in'}</button>
        </form>
        <div className="divider">or try a demo account</div>
        <div className="demo-logins">
          {[['farmer@agri.lk', '👨‍🌾 Farmer'], ['buyer@agri.lk', '🛒 Buyer'], ['admin@agri.lk', '🛡️ Admin']].map(([email, label]) => (
            <button key={email} type="button" className="btn btn-outline" disabled={loading} onClick={() => doLogin(email, 'password123')}>
              {label}
            </button>
          ))}
        </div>
        <p className="muted" style={{ fontSize: '.8rem', marginTop: '.6rem' }}>Demo password: <code>password123</code></p>
        <p style={{ marginTop: '1.25rem' }}>New here? <Link to="/register">Create an account</Link></p>
      </div>
    </AuthLayout>
  );
}
