// Classification labels exactly as the NetGuard pipeline (or the flow CSV) wrote them.
// The dashboard never renames, merges or derives a label. It only gives each one a colour
// and sorts flows into benign / malicious / unlabeled from the label or decision it was given.

// Colours agreed for the pipeline's own labels.
const KNOWN_COLORS = {
  BENIGN: '#5b6b82',
  PORT_SCAN: '#d9a13b',
  HTTP_FLOOD: '#e05252',
  SLOW_HTTP: '#c2569a',
  'Unknown anomaly': '#8b97aa',
}

// Any other label (for example from a CICFlowMeter CSV) gets a stable colour from this list.
const PALETTE = ['#4c8dff', '#f97316', '#a78bfa', '#2dd4bf', '#f472b6', '#facc15', '#60a5fa', '#fb7185', '#34d399', '#e879f9']

export const NO_LABEL_TEXT = '(no label)'

export function isBenignLabel(label) {
  return typeof label === 'string' && label.trim().toLowerCase() === 'benign'
}

// CICFlowMeter writes "NeedManualLabel" when nobody labelled the capture.
export function isUnlabeled(label) {
  return label == null || String(label).trim() === '' || String(label).trim().toLowerCase() === 'needmanuallabel'
}

function hash(text) {
  let value = 0
  for (let i = 0; i < text.length; i += 1) value = (value * 31 + text.charCodeAt(i)) >>> 0
  return value
}

export function labelColor(label) {
  if (isUnlabeled(label)) return '#3d4a5e'
  if (KNOWN_COLORS[label]) return KNOWN_COLORS[label]
  if (isBenignLabel(label)) return KNOWN_COLORS.BENIGN
  return PALETTE[hash(String(label)) % PALETTE.length]
}

export function labelText(label) {
  return label == null || String(label).trim() === '' ? NO_LABEL_TEXT : String(label)
}

export function labelInfo(label) {
  return { text: labelText(label), color: labelColor(label) }
}

// Benign first, then the rest in alphabetical order.
export function orderLabels(labels) {
  return [...labels].sort((a, b) => {
    const rank = (label) => (isBenignLabel(label) ? 0 : isUnlabeled(label) ? 2 : 1)
    return rank(a) - rank(b) || labelText(a).localeCompare(labelText(b))
  })
}

export function legendItems(labels) {
  return labels.map((label) => ({ key: labelText(label), color: labelColor(label), text: labelText(label) }))
}

// Severity only exists on NetGuard service records. Flow CSVs carry none.
export const SEVERITIES = ['critical', 'high', 'medium', 'low', 'info']
export const SEVERITY_RANK = { critical: 4, high: 3, medium: 2, low: 1, info: 0 }

export function worseSeverity(a, b) {
  if (a == null) return b ?? null
  if (b == null) return a
  return (SEVERITY_RANK[a] ?? -1) >= (SEVERITY_RANK[b] ?? -1) ? a : b
}
