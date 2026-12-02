import { Link } from 'react-router-dom';
import Logo from './Logo';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div>
          <Logo />
          <p>Fresh produce straight from Sri Lankan farmers, with every price checked against live wholesale market data.</p>
        </div>
        <div>
          <h4>Marketplace</h4>
          <ul>
            <li><Link to="/">Browse produce</Link></li>
            <li><Link to="/prices">Market prices</Link></li>
            <li><Link to="/weather">Farm weather</Link></li>
          </ul>
        </div>
        <div>
          <h4>Account</h4>
          <ul>
            <li><Link to="/register">Sell your harvest</Link></li>
            <li><Link to="/login">Log in</Link></li>
            <li><Link to="/dashboard">Dashboard</Link></li>
          </ul>
        </div>
        <div>
          <h4>Developers</h4>
          <ul>
            <li><Link to="/lab">Web Services Lab</Link></li>
            <li><a href="/api/docs" target="_blank" rel="noreferrer">REST API docs</a></li>
            <li><a href="/soap/marketprice?wsdl" target="_blank" rel="noreferrer">SOAP WSDL</a></li>
          </ul>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Agri Market Portal · IS 7108 Web Service Technology</span>
        <span>REST · SOAP · WSDL · SSE · Weather data by <a href="https://open-meteo.com" target="_blank" rel="noreferrer">Open-Meteo.com</a></span>
      </div>
    </footer>
  );
}
