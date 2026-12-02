import { rs } from '../utils/format';

/** Displays the result of the SOAP CheckFairPrice operation. */
export default function PriceVerdict({ check }) {
  if (!check) return null;
  const cls = { FAIR: 'success', LOW: 'warning', HIGH: 'warning' }[check.verdict] || 'info';
  return (
    <div className={`alert alert-${cls}`}>
      <div>
        <b>Price check (SOAP): {check.verdict}</b>
        <div>{check.message}</div>
        {check.avgPrice > 0 && (
          <small className="muted">
            Market range {rs(check.minPrice)} – {rs(check.maxPrice)} · average {rs(check.avgPrice)}
          </small>
        )}
      </div>
    </div>
  );
}
