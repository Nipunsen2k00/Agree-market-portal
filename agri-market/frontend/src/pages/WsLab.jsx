import { useCallback, useEffect, useState } from 'react';
import api, { errorMessage } from '../api/client';
import Alert from '../components/Alert';
import formatXml from '../utils/formatXml';

/**
 * WEB SERVICES LAB - a page made for the live demo.
 *  1. Service registry / discovery - live status of every service
 *  2. Raw SOAP client - write a SOAP envelope and POST it straight to the SOAP service
 *  3. Content negotiation - the same REST resource as JSON and as XML
 *  4. Service contracts - WSDL, OpenAPI, Swagger UI
 */

const SOAP_URL = '/soap/marketprice'; // proxied by Vite to http://localhost:8001
const NS = 'http://agrimarket.lk/marketprice';

const envelope = (body, header = '') => `<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"
               xmlns:tns="${NS}"${header ? `
               xmlns:wsse="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd"` : ''}>
  <soap:Header>${header}</soap:Header>
  <soap:Body>
${body}
  </soap:Body>
</soap:Envelope>`;

const WSSE = `
    <wsse:Security>
      <wsse:UsernameToken>
        <wsse:Username>agri-admin</wsse:Username>
        <wsse:Password Type="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-username-token-profile-1.0#PasswordText">admin-secret</wsse:Password>
      </wsse:UsernameToken>
    </wsse:Security>
  `;

const UPDATE_BODY = `    <tns:UpdateMarketPriceRequest>
      <tns:cropName>Carrot</tns:cropName>
      <tns:market>Dambulla</tns:market>
      <tns:minPrice>240</tns:minPrice>
      <tns:maxPrice>300</tns:maxPrice>
    </tns:UpdateMarketPriceRequest>`;

const TEMPLATES = {
  GetCropList: { action: 'GetCropList', xml: envelope('    <tns:GetCropListRequest/>') },
  GetMarketList: { action: 'GetMarketList', xml: envelope('    <tns:GetMarketListRequest/>') },
  GetMarketPrice: {
    action: 'GetMarketPrice',
    xml: envelope(`    <tns:GetMarketPriceRequest>
      <tns:cropName>Carrot</tns:cropName>
    </tns:GetMarketPriceRequest>`),
  },
  CheckFairPrice: {
    action: 'CheckFairPrice',
    xml: envelope(`    <tns:CheckFairPriceRequest>
      <tns:cropName>Tomato</tns:cropName>
      <tns:offeredPrice>150</tns:offeredPrice>
    </tns:CheckFairPriceRequest>`),
  },
  GetPriceHistory: {
    action: 'GetPriceHistory',
    xml: envelope(`    <tns:GetPriceHistoryRequest>
      <tns:cropName>Carrot</tns:cropName>
      <tns:days>7</tns:days>
    </tns:GetPriceHistoryRequest>`),
  },
  'UpdateMarketPrice (with WS-Security)': { action: 'UpdateMarketPrice', xml: envelope(UPDATE_BODY, WSSE) },
  'UpdateMarketPrice (NO security -> Fault)': { action: 'UpdateMarketPrice', xml: envelope(UPDATE_BODY) },
  'Fault: unknown crop': {
    action: 'GetMarketPrice',
    xml: envelope(`    <tns:GetMarketPriceRequest>
      <tns:cropName>Mango</tns:cropName>
    </tns:GetMarketPriceRequest>`),
  },
};

function RegistryPanel() {
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [auto, setAuto] = useState(true);

  const load = useCallback(() => {
    api.get('/registry/health').then(({ data }) => { setReport(data); setError(''); }).catch((err) => setError(errorMessage(err)));
  }, []);

  useEffect(() => {
    load();
    if (!auto) return undefined;
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [auto, load]);

  return (
    <div className="card">
      <div className="page-head">
        <div>
          <h3>1. Service registry & discovery</h3>
          <p className="muted">
            The SOAP service <b>registers itself</b> on startup and sends a heartbeat every 15 s. The REST API <b>discovers</b> the WSDL
            address from here (<code>GET /api/registry/services/MarketPriceService</code>). Stop the SOAP service and it turns DOWN.
          </p>
        </div>
        <div className="row">
          <label className="row"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> auto refresh</label>
          <button className="btn btn-light btn-small" onClick={load}>Check now</button>
        </div>
      </div>
      <Alert onClose={() => setError('')}>{error}</Alert>
      {report && (
        <>
          <table className="table">
            <thead><tr><th>Service</th><th>Type</th><th>Registry</th><th>Live check</th><th>Latency</th><th>Endpoint / contract</th><th>Operations</th></tr></thead>
            <tbody>
              {report.data.map((s) => (
                <tr key={s.name}>
                  <td><b>{s.name}</b><br /><small className="muted">{s.description}</small></td>
                  <td>{s.type}{s.version && <small className="muted"> v{s.version}</small>}</td>
                  <td>
                    <span className={`dot ${s.status === 'UP' ? 'up' : 'down'}`} /> {s.status}
                    {s.secondsSinceHeartbeat !== undefined && <><br /><small className="muted">heartbeat {s.secondsSinceHeartbeat}s ago</small></>}
                  </td>
                  <td><span className={`dot ${s.live === 'UP' ? 'up' : 'down'}`} /> {s.live}</td>
                  <td>{s.latencyMs} ms</td>
                  <td>
                    <code className="wrap">{s.endpoint}</code>
                    {s.wsdl && <><br /><a href={s.wsdl.replace(/^http:\/\/localhost:8001/, '')} target="_blank" rel="noreferrer">WSDL</a></>}
                    {s.docs && <><br /><a href="/api/docs" target="_blank" rel="noreferrer">Swagger UI</a></>}
                  </td>
                  <td><small>{(s.operations || []).join(', ')}</small></td>
                </tr>
              ))}
            </tbody>
          </table>
          <small className="muted">
            Checked {new Date(report.checkedAt).toLocaleTimeString()} · live SSE connections: {report.liveConnections.connections} ({report.liveConnections.users} users)
          </small>
        </>
      )}
    </div>
  );
}

function SoapClientPanel() {
  const [name, setName] = useState('GetMarketPrice');
  const [xml, setXml] = useState(TEMPLATES.GetMarketPrice.xml);
  const [action, setAction] = useState(TEMPLATES.GetMarketPrice.action);
  const [res, setRes] = useState(null);
  const [sending, setSending] = useState(false);

  const pick = (n) => {
    setName(n);
    setXml(TEMPLATES[n].xml);
    setAction(TEMPLATES[n].action);
    setRes(null);
  };

  const send = async () => {
    setSending(true);
    const started = performance.now();
    try {
      // Plain fetch: a real SOAP 1.1 call is just an HTTP POST with an XML body + SOAPAction header
      const r = await fetch(SOAP_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/xml; charset=utf-8', SOAPAction: `"${NS}/${action}"` },
        body: xml,
      });
      const text = await r.text();
      setRes({ status: r.status, ms: Math.round(performance.now() - started), body: text, fault: text.includes(':Fault>') });
    } catch (err) {
      setRes({ status: 'NETWORK ERROR', ms: 0, body: `${err.message}\nIs the SOAP service running on port 8001?`, fault: true });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="card">
      <h3>2. Raw SOAP client (browser → SOAP service)</h3>
      <p className="muted">
        Edit the SOAP envelope and send it as <code>POST {SOAP_URL}</code> with header <code>SOAPAction: "{NS}/{action}"</code>.
        No REST API involved: this is pure SOAP/XML over HTTP.
      </p>
      <div className="row">
        <select value={name} onChange={(e) => pick(e.target.value)}>
          {Object.keys(TEMPLATES).map((t) => <option key={t}>{t}</option>)}
        </select>
        <button className="btn" onClick={send} disabled={sending}>{sending ? 'Sending…' : 'Send SOAP request'}</button>
      </div>
      <div className="soap-grid" style={{ marginTop: '.75rem' }}>
        <div>
          <h4>Request envelope (editable)</h4>
          <textarea className="code code-edit" value={xml} onChange={(e) => setXml(e.target.value)} spellCheck="false" rows={18} />
        </div>
        <div>
          <h4>
            Response {res && <span className={`status ${res.fault ? 'bad' : 'ok'}`}>HTTP {res.status}{res.fault ? ' · SOAP Fault' : ''} · {res.ms} ms</span>}
          </h4>
          <pre className="code" style={{ minHeight: '22rem' }}>{res ? formatXml(res.body) : 'Press "Send SOAP request"…'}</pre>
        </div>
      </div>
    </div>
  );
}

const NEGOTIATION_URLS = ['/listings?limit=1', '/market/crops', '/farmers/1', '/weather/districts', '/orders'];

function NegotiationPanel() {
  const [url, setUrl] = useState(NEGOTIATION_URLS[0]);
  const [out, setOut] = useState(null);

  const run = async () => {
    const token = localStorage.getItem('token');
    const get = async (accept) => {
      const r = await fetch(`/api${url}`, { headers: { Accept: accept, ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
      return { status: r.status, type: r.headers.get('content-type'), body: await r.text() };
    };
    try {
      const [json, xml] = await Promise.all([get('application/json'), get('application/xml')]);
      let pretty = json.body;
      try { pretty = JSON.stringify(JSON.parse(json.body), null, 2); } catch { /* not JSON */ }
      setOut({ json: { ...json, body: pretty }, xml: { ...xml, body: formatXml(xml.body) } });
    } catch (err) {
      setOut({ json: { status: 'ERR', type: '-', body: err.message }, xml: { status: 'ERR', type: '-', body: err.message } });
    }
  };

  return (
    <div className="card">
      <h3>3. Content negotiation: one REST resource, two formats</h3>
      <p className="muted">
        The same URL is requested twice. Only the <code>Accept</code> header changes; the server answers with JSON or XML
        (also possible with <code>?format=xml</code>).
      </p>
      <div className="row">
        <code>GET /api</code>
        <select value={url} onChange={(e) => setUrl(e.target.value)}>{NEGOTIATION_URLS.map((u) => <option key={u}>{u}</option>)}</select>
        <button className="btn" onClick={run}>Request both</button>
      </div>
      {out && (
        <div className="soap-grid" style={{ marginTop: '.75rem' }}>
          <div>
            <h4>Accept: application/json → <code>{out.json.type}</code> ({out.json.status})</h4>
            <pre className="code">{out.json.body}</pre>
          </div>
          <div>
            <h4>Accept: application/xml → <code>{out.xml.type}</code> ({out.xml.status})</h4>
            <pre className="code">{out.xml.body}</pre>
          </div>
        </div>
      )}
    </div>
  );
}

function ContractsPanel() {
  const [wsdl, setWsdl] = useState('');
  const [error, setError] = useState('');
  const loadWsdl = () =>
    fetch(`${SOAP_URL}?wsdl`)
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.text(); })
      .then((t) => setWsdl(formatXml(t)))
      .catch((err) => setError(`Cannot load WSDL: ${err.message}`));

  return (
    <div className="card">
      <h3>4. Service contracts</h3>
      <p className="muted">
        <b>WSDL</b> describes the SOAP service (types, messages, portType, binding, service).
        <b> OpenAPI 3</b> describes the REST API in the same machine-readable way.
      </p>
      <div className="row">
        <button className="btn btn-light" onClick={loadWsdl}>Show WSDL</button>
        <a className="btn btn-light" href="/api/docs" target="_blank" rel="noreferrer">Swagger UI (OpenAPI)</a>
        <a className="btn btn-light" href="/api/openapi.json" target="_blank" rel="noreferrer">openapi.json</a>
        <a className="btn btn-light" href={`${SOAP_URL}?wsdl`} target="_blank" rel="noreferrer">Raw WSDL</a>
      </div>
      <Alert onClose={() => setError('')}>{error}</Alert>
      {wsdl && <pre className="code" style={{ marginTop: '.75rem', maxHeight: 500 }}>{wsdl}</pre>}
    </div>
  );
}

export default function WsLab() {
  return (
    <div>
      <div className="page-head">
        <div>
          <h2>🧪 Web Services Lab</h2>
          <p className="muted">See the web service technologies behind the website working live.</p>
        </div>
      </div>
      <RegistryPanel />
      <SoapClientPanel />
      <NegotiationPanel />
      <ContractsPanel />
    </div>
  );
}
