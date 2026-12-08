import { useCountUp } from '../hooks/useCountUp'

// One number with a label. format() turns the animated value into text.
export default function KpiCard({ label, value, format = (v) => Math.round(v).toLocaleString(), sub, color, danger = false }) {
  const shown = useCountUp(value ?? 0)
  return (
    <div className={`kpi ${danger ? 'danger' : ''}`} style={color ? { '--kpi-color': color } : undefined}>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value == null ? '–' : format(shown)}</div>
      {sub && <div className="kpi-sub">{sub}</div>}
    </div>
  )
}

export function KpiSkeleton() {
  return (
    <div className="kpi">
      <div className="skeleton" style={{ height: 12, width: '50%' }} />
      <div className="skeleton" style={{ height: 26, width: '70%', marginTop: 6 }} />
    </div>
  )
}
