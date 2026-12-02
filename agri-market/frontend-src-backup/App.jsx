import { Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import ApiInspector from './components/ApiInspector';
import Marketplace from './pages/Marketplace';
import ListingDetail from './pages/ListingDetail';
import MarketPrices from './pages/MarketPrices';
import Weather from './pages/Weather';
import Dashboard from './pages/Dashboard';
import MyListings from './pages/MyListings';
import Orders from './pages/Orders';
import Admin from './pages/Admin';
import WsLab from './pages/WsLab';
import Login from './pages/Login';
import Register from './pages/Register';

export default function App() {
  return (
    <>
      <Navbar />
      <main className="container">
        <Routes>
          <Route path="/" element={<Marketplace />} />
          <Route path="/listings/:id" element={<ListingDetail />} />
          <Route path="/prices" element={<MarketPrices />} />
          <Route path="/weather" element={<Weather />} />
          <Route path="/lab" element={<WsLab />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/my-listings" element={<ProtectedRoute role="farmer"><MyListings /></ProtectedRoute>} />
          <Route path="/orders" element={<ProtectedRoute><Orders /></ProtectedRoute>} />
          <Route path="/admin" element={<ProtectedRoute role="admin"><Admin /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer className="footer muted">
        IS 7108 Web Service Technology · Agri Market Portal · REST + SOAP + WSDL + SSE · Weather data by Open-Meteo.com
      </footer>
      <ApiInspector />
    </>
  );
}
