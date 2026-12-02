import { useEffect, useState } from 'react';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import useLookups from '../hooks/useLookups';
import Alert from '../components/Alert';

/** Weather comes from the external Open-Meteo REST API, via our Express API. */
export default function Weather() {
  const { user } = useAuth();
  const { districts } = useLookups();
  const [district, setDistrict] = useState(user?.district || 'Nuwara Eliya');
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .get(`/weather/${encodeURIComponent(district)}`)
      .then(({ data }) => setWeather(data.data))
      .catch((err) => { setWeather(null); setError(errorMessage(err)); })
      .finally(() => setLoading(false));
  }, [district]);

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>Farm Weather</h2>
          <p className="muted">From the external <b>Open-Meteo REST API</b> (JSON)</p>
        </div>
        <select value={district} onChange={(e) => setDistrict(e.target.value)}>
          {districts.map((d) => <option key={d}>{d}</option>)}
        </select>
      </div>

      <Alert onClose={() => setError('')}>{error}</Alert>
      {loading && <p className="muted">Loading weather…</p>}

      {weather && !loading && (
        <>
          <div className="card weather-now">
            <div className="temp">{Math.round(weather.current.temperature)}°C</div>
            <div>
              <h3>{weather.district}: {weather.current.condition}</h3>
              <p className="muted">
                Humidity {weather.current.humidity}% · Wind {weather.current.windSpeed} km/h · Rain {weather.current.rainMm} mm
              </p>
            </div>
          </div>

          <div className="grid">
            {weather.forecast.map((d) => (
              <div key={d.date} className="card">
                <h4>{new Date(d.date).toLocaleDateString('en-LK', { weekday: 'long', month: 'short', day: 'numeric' })}</h4>
                <p>{d.condition}</p>
                <p className="muted">{d.minTemp}°C – {d.maxTemp}°C · Rain {d.rainMm} mm</p>
              </div>
            ))}
          </div>

          <div className="card">
            <h3>🌱 Farming advice</h3>
            <ul>{weather.advice.map((a) => <li key={a}>{a}</li>)}</ul>
            <small className="muted">Source: {weather.source}{weather.cached ? ' (cached)' : ''}</small>
          </div>
        </>
      )}
    </div>
  );
}
