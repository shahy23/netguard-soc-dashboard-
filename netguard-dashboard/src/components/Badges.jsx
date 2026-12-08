import { labelInfo } from '../utils/labels'

// Severity exactly as the record has it. Flow CSVs have none: shown as a dash.
export function SeverityBadge({ severity }) {
  if (severity == null) return <span className="muted" title="This source carries no severity">–</span>
  return <span className={`badge sev-${severity}`}>{String(severity).toUpperCase()}</span>
}

// The label text exactly as the pipeline wrote it.
export function LabelBadge({ label }) {
  const info = labelInfo(label)
  return <span className="badge label-badge" style={{ color: info.color }}>{info.text}</span>
}

export function LabelDot({ label }) {
  return <span className="label-dot" style={{ background: labelInfo(label).color }} />
}

const STATUS_TEXT = { malicious: 'Malicious', benign: 'Benign', unlabeled: 'Unlabeled' }

export function StatusText({ status }) {
  return <span className={`flow-status ${status}`}>{STATUS_TEXT[status] ?? status}</span>
}
