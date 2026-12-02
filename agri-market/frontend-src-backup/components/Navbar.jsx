import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <NavLink to="/" className="brand">🌾 Agri Market</NavLink>
      <nav>
        <NavLink to="/" end>Marketplace</NavLink>
        <NavLink to="/prices">Market Prices</NavLink>
        <NavLink to="/weather">Weather</NavLink>
        {user && <NavLink to="/dashboard">Dashboard</NavLink>}
        {user?.role === 'farmer' && <NavLink to="/my-listings">My Listings</NavLink>}
        {user && <NavLink to="/orders">Orders</NavLink>}
        {user?.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
        <NavLink to="/lab">🧪 WS Lab</NavLink>
      </nav>
      <div className="nav-user">
        {user ? (
          <>
            <NotificationBell />
            <span className="badge">{user.role}</span>
            <span className="muted">{user.fullName}</span>
            <button className="btn btn-light" onClick={handleLogout}>Logout</button>
          </>
        ) : (
          <>
            <NavLink to="/login">Login</NavLink>
            <NavLink to="/register" className="btn btn-light">Register</NavLink>
          </>
        )}
      </div>
    </header>
  );
}
