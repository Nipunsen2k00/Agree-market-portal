/**
 * Small dependency-free SVG line chart.
 * points: [{ label: '2026-11-20', value: 250 }, ...]
 */
export default function LineChart({ points = [], height = 220, format = (v) => v, color = 'var(--green)' }) {
  if (!points.length) return <p className="muted">No data</p>;

  const W = 640;
  const H = height;
  const pad = { top: 16, right: 16, bottom: 28, left: 64 };
  const values = points.map((p) => p.value);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) { min -= 1; max += 1; }
  const span = max - min;
  const allPositive = values.every((v) => v >= 0);
  min -= span * 0.1;
  max += span * 0.1;
  if (allPositive && min < 0) min = 0; // prices / sales are never negative

  const x = (i) => pad.left + (points.length === 1 ? 0 : (i / (points.length - 1)) * (W - pad.left - pad.right));
  const y = (v) => pad.top + (1 - (v - min) / (max - min)) * (H - pad.top - pad.bottom);

  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const area = `${line} L${x(points.length - 1).toFixed(1)},${H - pad.bottom} L${x(0).toFixed(1)},${H - pad.bottom} Z`;
  const ticks = [0, 0.5, 1].map((t) => min + t * (max - min));
  const labelIdx = [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])];
  const dot = points.length <= 31;

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="line chart">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.left} x2={W - pad.right} y1={y(t)} y2={y(t)} className="chart-grid" />
          <text x={pad.left - 8} y={y(t) + 4} textAnchor="end" className="chart-label">{format(Math.round(t * 100) / 100)}</text>
        </g>
      ))}
      <path d={area} fill={color} opacity="0.12" />
      <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
      {dot && points.map((p, i) => (
        <circle key={p.label} cx={x(i)} cy={y(p.value)} r="3.5" fill="#fff" stroke={color} strokeWidth="2">
          <title>{`${p.label}: ${format(p.value)}`}</title>
        </circle>
      ))}
      {labelIdx.map((i) => (
        <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'} className="chart-label">
          {points[i].label}
        </text>
      ))}
    </svg>
  );
}
