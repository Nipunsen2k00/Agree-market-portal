/** Full-width, friendly error panel with an optional retry button and technical detail. */
export default function ErrorState({ title = 'Something went wrong', message, detail, onRetry, retrying }) {
  return (
    <div className="error-state" role="alert">
      <div className="error-ico" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
          <path d="M12 9v4M12 17h.01" />
        </svg>
      </div>
      <h3>{title}</h3>
      {message && <p className="muted">{message}</p>}
      {onRetry && (
        <button className="btn" onClick={onRetry} disabled={retrying}>
          {retrying ? 'Retrying…' : '↻ Try again'}
        </button>
      )}
      {detail && (
        <details>
          <summary>Technical details</summary>
          <code>{detail}</code>
        </details>
      )}
    </div>
  );
}
