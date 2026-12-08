// What the NetGuard service (netguard/service.py) offers today, and what it does not.
// Missing pieces are reported in words; the dashboard does not assume endpoints that do not exist.

export const BACKEND = {
  service: 'netguard/service.py',
  schema: 'netguard-alert-v1',
}

export const EXISTING_ENDPOINTS = [
  { method: 'GET', path: '/health', purpose: 'Service and storage health (no token needed)' },
  { method: 'GET', path: '/api/summary', purpose: 'Record counts by source and decision, service counters, sensor diagnostics' },
  { method: 'GET', path: '/api/events', purpose: 'netguard-alert-v1 records, newest first, up to 1000 a call. Query: limit, after, before, source (ml | syslog), run_id' },
]

// Shown where a page would need data the service does not provide.
export const GAPS = {
  packets: {
    title: 'Packets are not served by the backend',
    text: 'The service stores flow records and syslog events only. It has no endpoint that lists capture files or returns packets, so in live mode this page reads PCAP files you open from the lab (lab/captures).',
  },
  alertStatus: {
    title: 'Alert status cannot be changed',
    text: 'Records have no status field and the service has no operation to acknowledge or close an alert, so every alert shows as Open.',
  },
  bytes: {
    title: 'No byte counts in service records',
    text: 'netguard-alert-v1 evidence carries packet counts but no byte counts or inter-arrival times. Flow CSVs from CICFlowMeter include them.',
  },
  severity: {
    title: 'No severity in flow CSVs',
    text: 'Only service records carry a severity. Flows from CSV files show "–".',
  },
  topology: {
    title: 'No topology endpoint',
    text: 'The map is drawn from the lab docker-compose file (src/config/labTopology.js), not from the backend.',
  },
  push: {
    title: 'No push channel',
    text: 'The service has no WebSocket, so the dashboard polls GET /api/events?after=<last sequence>.',
  },
}
