import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';
import Logo from './Logo';

const initials = (name = '') => name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  // Close the mobile menu whenever the page changes
  useEffect(() => setOpen(false), [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className={`navbar${open ? ' open' : ''}`}>
      <Logo />
      <button className="nav-toggle" onClick={() => setOpen(!open)} aria-label="Toggle menu" aria-expanded={open}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          {open ? <path d="M18 6 6 18M6 6l12 12" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      <nav>
        <NavLink to="/" end>Marketplace</NavLink>
        <NavLink to="/prices">Market Prices</NavLink>
        <NavLink to="/weather">Weather</NavLink>
        {user && <NavLink to="/dashboard">Dashboard</NavLink>}
        {user?.role === 'farmer' && <NavLink to="/my-listings">My Listings</NavLink>}
        {user && <NavLink to="/orders">Orders</NavLink>}
        {user?.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
        <NavLink to="/lab" className="nav-lab">🧪 WS Lab</NavLink>
      </nav>
      <div className="nav-user">
        {user ? (
          <>
            <NotificationBell />
            <div className="user-chip">
              <span className="avatar">{initials(user.fullName)}</span>
              <span className="user-meta">
                <strong>{user.fullName}</strong>
                <small>{user.role}</small>
              </span>
            </div>
            <button className="btn btn-outline btn-small" onClick={handleLogout}>Log out</button>
          </>
        ) : (
          <>
            <NavLink to="/login" className="nav-login">Log in</NavLink>
            <NavLink to="/register" className="btn">Get started</NavLink>
          </>
        )}
      </div>
    </header>
  );
}
