// Global filters (top bar): capture session, time range, source/target IP, protocol, label.
// They apply on every page. The time range counts back from the newest record, so an
// older capture or flow file still shows up.
import { createContext, useContext, useMemo, useState } from 'react'
import { useNetGuardData } from './useNetGuardData'
import { groupAlerts } from '../utils/alerts'
import { labelText } from '../utils/labels'

export const TIME_RANGES = [
  { id: 'all', text: 'All records', ms: null },
  { id: '5m', text: 'Last 5 minutes', ms: 5 * 60000 },
  { id: '15m', text: 'Last 15 minutes', ms: 15 * 60000 },
  { id: '1h', text: 'Last hour', ms: 3600000 },
  { id: '6h', text: 'Last 6 hours', ms: 6 * 3600000 },
  { id: '24h', text: 'Last 24 hours', ms: 24 * 3600000 },
]

const EMPTY = { session: 'all', range: 'all', srcIp: '', dstIp: '', proto: 'all', label: 'all' }

const FiltersContext = createContext(null)

export function FiltersProvider({ children }) {
  const [filters, setFilters] = useState(EMPTY)
  const value = useMemo(() => ({
    filters,
    setFilter: (key, val) => setFilters((current) => ({ ...current, [key]: val })),
    clearFilters: () => setFilters(EMPTY),
    activeCount: ['srcIp', 'dstIp'].filter((key) => filters[key]).length
      + ['proto', 'label'].filter((key) => filters[key] !== 'all').length,
  }), [filters])
  return <FiltersContext.Provider value={value}>{children}</FiltersContext.Provider>
}

export function useFilters() {
  return useContext(FiltersContext)
}

function matches(flow, filters, fromMs) {
  if (filters.session !== 'all' && flow.session !== filters.session) return false
  if (fromMs != null && !(flow.tsMs >= fromMs)) return false
  if (filters.srcIp && !flow.srcIp?.includes(filters.srcIp.trim())) return false
  if (filters.dstIp && !flow.dstIp?.includes(filters.dstIp.trim())) return false
  if (filters.proto !== 'all' && flow.proto !== filters.proto) return false
  if (filters.label !== 'all' && labelText(flow.label) !== filters.label) return false
  return true
}

// The data every page reads: records after the global filters, plus grouped alerts.
export function useFilteredData() {
  const data = useNetGuardData()
  const { filters } = useFilters()
  return useMemo(() => {
    const range = TIME_RANGES.find((item) => item.id === filters.range)
    const fromMs = range?.ms != null && data.newestMs != null ? data.newestMs - range.ms : null
    const flows = data.flows.filter((flow) => matches(flow, filters, fromMs))
    const logs = data.logs.filter((log) =>
      (filters.session === 'all' || log.session === filters.session)
      && (fromMs == null || log.tsMs >= fromMs))
    const sessions = [...new Set([...data.flows, ...data.logs].map((item) => item.session))].sort()
    return { ...data, flows, logs, alerts: groupAlerts(flows), sessions, fromMs }
  }, [data, filters])
}
