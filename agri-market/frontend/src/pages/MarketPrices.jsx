import { useEffect, useState } from 'react';
import api, { errorMessage } from '../api/client';
import useLookups from '../hooks/useLookups';
import Alert from '../components/Alert';
import PriceVerdict from '../components/PriceVerdict';
import SoapXmlViewer from '../components/SoapXmlViewer';
import LineChart from '../components/LineChart';
import { rs } from '../utils/format';

/**
 * Market prices come from the SOAP MarketPriceService.
 * Browser --(REST/JSON)--> Express API --(SOAP/XML)--> SOAP service --> Postgres
 */
export default function MarketPrices() {
  const { crops } = useLookups();
  const [crop, setCrop] = useState('');
  const [result, setResult] = useState(null);
  const [soap, setSoap] = useState(null);
  const [showXml, setShowXml] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [days, setDays] = useState(30);
  const [market, setMarket] = useState('');
  const [history, setHistory] = useState(null);

  const [offer, setOffer] = useState('');
  const [check, setCheck] = useState(null);

  useEffect(() => {
    if (!crop && crops.length) setCrop(crops[0].name);
  }, [crops, crop]);

  useEffect(() => {
    if (!crop) return;
    setLoading(true);
    setError('');
    setCheck(null);
    api
      .get(`/market/prices/${encodeURIComponent(crop)}`, { params: { debug: true } })
      .then(({ data }) => { setResult(data.data); setSoap(data.soap); })
      .catch((err) => { setResult(null); setSoap(err.response?.data?.details?.soap || null); setError(errorMessage(err)); })
      .finally(() => setLoading(false));
  }, [crop]);

  // SOAP GetPriceHistory -> trend chart
  useEffect(() => {
    if (!crop) return;
    api
      .get(`/market/history/${encodeURIComponent(crop)}`, { params: { days, ...(market ? { market } : {}), debug: true } })
      .then(({ data }) => { setHistory(data.data); setSoap(data.soap); })
      .catch((err) => { setHistory(null); setError(errorMessage(err)); });
  }, [crop, days, market]);

  const checkPrice = async (e) => {
    e.preventDefault();
    if (!(Number(offer) > 0)) return setError('Enter a price greater than 0');
    setError('');
    try {
      const { data } = await api.post('/market/check-price?debug=true', { cropName: crop, offeredPrice: Number(offer) });
      setCheck(data.data);
      setSoap(data.soap);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h2>Wholesale Market Prices</h2>
          <p className="muted">Live data from the <b>SOAP Market Price Service</b> (WSDL: GetMarketPrice, CheckFairPrice)</p>
        </div>
        <select value={crop} onChange={(e) => { setCrop(e.target.value); setMarket(''); }}>
          {crops.map((c) => <option key={c.id}>{c.name}</option>)}
        </select>
      </div>

      <Alert onClose={() => setError('')}>{error}</Alert>

      <div className="card">
        {loading ? <p className="muted">Calling SOAP service…</p> : result && (
          <table className="table">
            <thead>
              <tr><th>Market</th><th>Min</th><th>Max</th><th>Average</th><th>Weekly change</th><th>Date</th></tr>
            </thead>
            <tbody>
              {result.prices.map((p) => (
                <tr key={p.market}>
                  <td>{p.market}</td>
                  <td>{rs(p.minPrice)}</td>
                  <td>{rs(p.maxPrice)}</td>
                  <td><b>{rs(p.avgPrice)}</b> / {result.unit}</td>
                  <td className={p.weeklyChange >= 0 ? 'up' : 'down'}>
                    {p.weeklyChange >= 0 ? '▲' : '▼'} {Math.abs(p.weeklyChange)}%
                  </td>
                  <td>{p.priceDate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <div className="page-head">
          <div>
            <h3>Price trend (SOAP GetPriceHistory)</h3>
            {history && (
              <span className={history.changePercent >= 0 ? 'up' : 'down'}>
                {history.changePercent >= 0 ? '▲' : '▼'} {Math.abs(history.changePercent)}% over {history.days} days · {history.market === 'ALL' ? 'average of all markets' : history.market}
              </span>
            )}
          </div>
          <div className="row">
            <select value={market} onChange={(e) => setMarket(e.target.value)}>
              <option value="">All markets</option>
              {(result?.prices || []).map((p) => <option key={p.market}>{p.market}</option>)}
            </select>
            {[7, 14, 30].map((d) => (
              <button key={d} className={`btn btn-small ${days === d ? '' : 'btn-light'}`} onClick={() => setDays(d)}>{d} days</button>
            ))}
          </div>
        </div>
        {history && <LineChart points={history.points.map((p) => ({ label: p.date, value: p.avgPrice }))} format={(v) => `Rs.${v}`} />}
      </div>

      <div className="card">
        <h3>Fair price checker</h3>
        <form className="row" onSubmit={checkPrice}>
          <input type="number" min="0.01" step="0.01" placeholder={`Price per kg of ${crop}`} value={offer} onChange={(e) => setOffer(e.target.value)} />
          <button className="btn">Check price</button>
        </form>
        <PriceVerdict check={check} />
      </div>

      <div className="card">
        <button className="btn btn-light" onClick={() => setShowXml(!showXml)}>
          {showXml ? 'Hide' : 'Show'} SOAP XML messages
        </button>
        {showXml && <SoapXmlViewer soap={soap} />}
      </div>
    </div>
  );
}
