import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../api/client';
import Alert from '../components/Alert';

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
    <div className="card auth-card">
      <h2>Login</h2>
      <Alert onClose={() => setError('')}>{error}</Alert>
      <form onSubmit={onSubmit} className="form">
        <label>Email<input name="email" type="email" value={form.email} onChange={onChange} required /></label>
        <label>Password<input name="password" type="password" value={form.password} onChange={onChange} required /></label>
        <button className="btn" disabled={loading}>{loading ? 'Logging in…' : 'Login'}</button>
      </form>
      <p className="muted">Quick demo login (password <code>password123</code>):</p>
      <div className="row">
        {[['farmer@agri.lk', '👨‍🌾 Farmer'], ['buyer@agri.lk', '🛒 Buyer'], ['admin@agri.lk', '🛡️ Admin']].map(([email, label]) => (
          <button key={email} type="button" className="btn btn-light btn-small" disabled={loading} onClick={() => doLogin(email, 'password123')}>
            {label}
          </button>
        ))}
      </div>
      <p>No account? <Link to="/register">Register</Link></p>
    </div>
  );
}
