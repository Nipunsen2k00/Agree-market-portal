import { useEffect, useState } from 'react';

/**
 * Checks GET /api/health once on load (and every 60 s while degraded) and shows a slim
 * banner when the REST API or its database is unavailable. Uses fetch so the check
 * does not clutter the API Inspector.
 */
export default function StatusBanner() {
  const [status, setStatus] = useState('ok'); // ok | degraded | down
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let timer;
    const check = async () => {
      try {
        const res = await fetch('/api/health', { signal: AbortSignal.timeout(8000) });
        const body = await res.json().catch(() => ({}));
        // Vite's proxy answers 5xx with no JSON body when the REST API itself is not running
        setStatus(body.status === 'degraded' ? 'degraded' : res.ok ? 'ok' : 'down');
      } catch (err) {
        // A timeout means the API is up but stuck (usually waiting on the database)
        setStatus(err.name === 'TimeoutError' ? 'degraded' : 'down');
      }
    };
    check();
    timer = setInterval(check, 60000);
    return () => clearInterval(timer);
  }, []);

  if (status === 'ok' || hidden) return null;

  return (
    <div className={`status-banner ${status}`}>
      <span className="pulse" />
      <span>
        {status === 'down'
          ? <><strong>The server is offline.</strong> Start the REST API to load marketplace data.</>
          : <><strong>Some services are unavailable.</strong> The server or its database isn't responding, so listings, prices and accounts may not load right now.</>}
      </span>
      <button className="alert-close" onClick={() => setHidden(true)} aria-label="Dismiss">×</button>
    </div>
  );
}
