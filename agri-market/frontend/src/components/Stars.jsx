/**
 * Star rating. Read-only by default; pass onChange to make it clickable.
 */
export default function Stars({ value = 0, count, onChange, size = '1rem' }) {
  const rounded = Math.round(value);
  return (
    <span className={`stars ${onChange ? 'stars-input' : ''}`} style={{ fontSize: size }} aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          className={n <= rounded ? 'on' : 'off'}
          onClick={onChange ? () => onChange(n) : undefined}
          role={onChange ? 'button' : undefined}
          title={onChange ? `${n} star${n > 1 ? 's' : ''}` : undefined}
        >
          ★
        </span>
      ))}
      {count !== undefined && <small className="muted"> {value ? Number(value).toFixed(1) : 'No ratings'}{count ? ` (${count})` : ''}</small>}
    </span>
  );
}
