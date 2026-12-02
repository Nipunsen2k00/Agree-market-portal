import { useEffect, useState } from 'react';
import { subscribeApiLog, clearApiLog } from '../api/client';
import SoapXmlViewer from './SoapXmlViewer';

/**
 * Floating panel that lists every REST call made by the website:
 * method, URL, status code, time, request JSON and response JSON.
 * Used during the live demo to show the request/response cycle.
 */
export default function ApiInspector() {
  const [open, setOpen] = useState(false);
  const [logs, setLogs] = useState([]);
  const [selected, setSelected] = useState(null);

  useEffect(() => subscribeApiLog(setLogs), []);

  const current = logs.find((l) => l.id === selected) || logs[0];

  return (
    <>
      <button className="inspector-toggle" onClick={() => setOpen(!open)}>
        {open ? '✕ Close' : `🔍 API Inspector (${logs.length})`}
      </button>

      {open && (
        <aside className="inspector">
          <div className="inspector-head">
            <b>REST API calls</b>
            <button className="btn btn-small btn-light" onClick={clearApiLog}>Clear</button>
          </div>
          <div className="inspector-body">
            <ul className="inspector-list">
              {logs.length === 0 && <li className="muted">No requests yet. Use the website…</li>}
              {logs.map((l) => (
                <li key={l.id} className={current?.id === l.id ? 'active' : ''} onClick={() => setSelected(l.id)}>
                  <span className={`method method-${l.method}`}>{l.method}</span>
                  <span className={`status ${String(l.status).startsWith('2') ? 'ok' : 'bad'}`}>{l.status}</span>
                  <span className="url">{l.url.replace(/^\/api/, '')}</span>
                </li>
              ))}
            </ul>
            {current && (
              <div className="inspector-detail">
                <p>
                  <b>{current.method}</b> <code>{current.url}</code> → <b>{current.status}</b> in {current.durationMs} ms
                  <span className="muted"> ({current.time})</span>
                </p>
                {current.responseHeaders && Object.keys(current.responseHeaders).length > 0 && (
                  <>
                    <h4>Response headers</h4>
                    <pre className="code">
                      {Object.entries(current.responseHeaders).map(([k, v]) => `${k}: ${v}`).join('\n')}
                    </pre>
                  </>
                )}
                {current.requestBody !== undefined && (
                  <>
                    <h4>Request body (JSON)</h4>
                    <pre className="code">{JSON.stringify(current.requestBody, null, 2)}</pre>
                  </>
                )}
                <h4>Response body (JSON)</h4>
                <pre className="code">
                  {JSON.stringify(
                    current.responseBody && current.responseBody.soap
                      ? { ...current.responseBody, soap: '…see XML below…' }
                      : current.responseBody,
                    null,
                    2
                  )}
                </pre>
                {current.responseBody?.soap && <SoapXmlViewer soap={current.responseBody.soap} />}
              </div>
            )}
          </div>
        </aside>
      )}
    </>
  );
}
