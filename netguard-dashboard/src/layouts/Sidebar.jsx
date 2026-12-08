import { NavLink } from 'react-router-dom'
import Icon from '../components/Icon'
import { useFilteredData } from '../hooks/useFilters'
import { useImports } from '../hooks/useImports'
import { SEVERITY_RANK } from '../utils/labels'

const PAGES = [
  { to: '/', label: 'Overview', icon: 'overview', end: true },
  { to: '/alerts', label: 'Alerts', icon: 'alerts' },
  { to: '/traffic', label: 'Network Traffic', icon: 'traffic' },
  { to: '/packets', label: 'Packet Analyzer', icon: 'packets' },
  { to: '/map', label: 'Network Map', icon: 'map' },
  { to: '/devices', label: 'Devices', icon: 'devices' },
  { to: '/analytics', label: 'Analytics', icon: 'analytics' },
]

const ACTIVE_WINDOW_MS = 10 * 60000

export default function Sidebar() {
  const { alerts, newestMs, mode } = useFilteredData()
  const { flowSets, captures } = useImports()
  // Pulses while an alert with high or critical severity (from the records) was seen in the last 10 minutes.
  const activeHigh = alerts.some((alert) => (SEVERITY_RANK[alert.severity] ?? -1) >= SEVERITY_RANK.high
    && newestMs != null && alert.lastSeenMs >= newestMs - ACTIVE_WINDOW_MS)

  return (
    <nav className="sidebar" aria-label="Main">
      <div className="brand">
        <img className="brand-mark" src="./favicon.svg" alt="" />
        <div>
          <div className="brand-name">NetGuard</div>
          <div className="brand-sub">Network SOC</div>
        </div>
      </div>
      <div className="nav-section">Monitor</div>
      {PAGES.slice(0, 2).map((page) => <SideLink key={page.to} page={page} badge={page.to === '/alerts' ? alerts.length : null} pulse={activeHigh} />)}
      <div className="nav-section">Investigate</div>
      {PAGES.slice(2, 6).map((page) => <SideLink key={page.to} page={page} />)}
      <div className="nav-section">Report</div>
      <SideLink page={PAGES[6]} />
      <div className="nav-section">Data</div>
      <SideLink page={{ to: '/sources', label: 'Data Sources', icon: 'upload' }} />
      <SideLink page={{ to: '/settings', label: 'Settings', icon: 'settings' }} />
      <div className="sidebar-foot">
        Source: {mode === 'files' ? 'opened files' : 'NetGuard service'}<br />
        {flowSets.length} flow file{flowSets.length === 1 ? '' : 's'} · {captures.length} PCAP{captures.length === 1 ? '' : 's'} open
      </div>
    </nav>
  )
}

function SideLink({ page, badge, pulse }) {
  return (
    <NavLink to={page.to} end={page.end} className="nav-link">
      <Icon name={page.icon} />
      {page.label}
      {badge > 0 && <span className={`nav-badge ${pulse ? 'pulse' : ''}`} title="Alerts in the current filters">{badge}</span>}
    </NavLink>
  )
}
