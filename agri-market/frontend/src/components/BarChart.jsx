/** Horizontal bar chart built with plain divs. items: [{ label, value }] */
export default function BarChart({ items = [], format = (v) => v }) {
  if (!items.length) return <p className="muted">No data yet</p>;
  const max = Math.max(...items.map((i) => Number(i.value) || 0)) || 1;
  return (
    <div className="bars">
      {items.map((i) => (
        <div key={i.label} className="bar-row">
          <span className="bar-label">{i.label}</span>
          <div className="bar-track">
            <div className="bar-fill" style={{ width: `${(Number(i.value) / max) * 100}%` }} />
          </div>
          <span className="bar-value">{format(i.value)}</span>
        </div>
      ))}
    </div>
  );
}
