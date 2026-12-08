import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import Icon from '../components/Icon'
import { LabelDot } from '../components/Badges'
import { useFilters, useFilteredData, TIME_RANGES } from '../hooks/useFilters'
import { useSettings } from '../hooks/useSettings'
import { useNetGuardData } from '../hooks/useNetGuardData'
import { useImports } from '../hooks/useImports'
import { labelText } from '../utils/labels'
import { labelsIn } from '../utils/stats'
import { deviceName } from '../utils/devices'
import { DEVICES } from '../config/labTopology'
import { alertIdFromKey } from '../utils/alerts'
import { formatAgo, formatTime } from '../utils/format'

function useOutside(ref, onOutside) {
  useEffect(() => {
    const handler = (event) => { if (ref.current && !ref.current.contains(event.target)) onOutside() }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [ref, onOutside])
}

function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return now
}

function ConnectionStatus({ status, lastUpdated }) {
  const now = useNow()
  const text = {
    loading: 'Connecting…',
    connected: `Connected · updated ${formatAgo(lastUpdated, now)}`,
    disconnected: 'Disconnected',
    unauthorized: 'Token rejected',
  }[status]
  return <span className="conn" role="status"><span className={`conn-dot ${status}`} />{text}</span>
}

function GlobalFilters() {
  const { filters, setFilter, clearFilters, activeCount } = useFilters()
  const { flows } = useNetGuardData()
  const labels = useMemo(() => labelsIn(flows), [flows])
  const protocols = useMemo(() => [...new Set(flows.map((flow) => flow.proto).filter(Boolean))].sort(), [flows])
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useOutside(ref, () => setOpen(false))
  return (
    <div style={{ position: 'relative' }} ref={ref}>
      <button className="btn" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <Icon name="filter" className="nav-icon" /> Filters{activeCount ? ` (${activeCount})` : ''}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="popover" style={{ width: 300 }} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}>
            <div className="popover-head"><strong>Global filters</strong><button className="btn small ghost" onClick={clearFilters}>Clear</button></div>
            <div className="stack">
              <label className="field">Source IP<input className="input" value={filters.srcIp} onChange={(e) => setFilter('srcIp', e.target.value)} placeholder="10.10.1.11" /></label>
              <label className="field">Destination IP<input className="input" value={filters.dstIp} onChange={(e) => setFilter('dstIp', e.target.value)} placeholder="10.10.10.10" /></label>
              <label className="field">Protocol
                <select className="select" value={filters.proto} onChange={(e) => setFilter('proto', e.target.value)}>
                  <option value="all">All protocols</option>
                  {protocols.map((proto) => <option key={proto}>{proto}</option>)}
                </select>
              </label>
              <label className="field">Label (as written by the pipeline)
                <select className="select" value={filters.label} onChange={(e) => setFilter('label', e.target.value)}>
                  <option value="all">All labels</option>
                  {labels.map((label) => <option key={labelText(label)} value={labelText(label)}>{labelText(label)}</option>)}
                </select>
              </label>
              <p className="muted" style={{ fontSize: 11.5 }}>Applied on every page.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function NotificationCenter({ notifications, onRead }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const navigate = useNavigate()
  useOutside(ref, () => setOpen(false))
  const unread = notifications.filter((item) => !item.read).length
  return (
    <div style={{ position: 'relative' }} ref={ref}>
      <button className="icon-button" onClick={() => setOpen((v) => !v)} aria-label={`Notifications, ${unread} unread`}>
        <Icon name="bell" />
        {unread > 0 && <span className="dot-count">{unread}</span>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="popover" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}>
            <div className="popover-head">
              <strong>New alert activity</strong>
              <button className="btn small ghost" onClick={onRead} disabled={!unread}>Mark all read</button>
            </div>
            {notifications.length === 0 && <p className="muted" style={{ padding: '8px 0' }}>Nothing new since this page opened.</p>}
            <div style={{ maxHeight: 360, overflowY: 'auto' }}>
              {notifications.map((item) => (
                <div key={item.id} className={`notification ${item.read ? '' : 'unread'}`}
                  onClick={() => { setOpen(false); navigate(`/alerts?alert=${alertIdFromKey(item.key)}`) }}>
                  <LabelDot label={item.label} />
                  <div style={{ minWidth: 0 }}>
                    <div><strong>{labelText(item.label)}</strong> <span className="muted">· {item.count} new flow{item.count > 1 ? 's' : ''}</span></div>
                    <div className="muted" style={{ fontSize: 11.5 }}>{deviceName(item.srcIp)} → {deviceName(item.dstIp)} · {formatTime(item.tsMs)}</div>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default function TopBar() {
  const data = useFilteredData()
  const { filters, setFilter } = useFilters()
  const { settings } = useSettings()
  const imports = useImports()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')

  const knownIps = [...new Set([...DEVICES.map((d) => d.ip), ...data.flows.slice(-2000).flatMap((f) => [f.srcIp, f.dstIp])])].filter(Boolean)

  function search(event) {
    event.preventDefault()
    const text = query.trim()
    if (!text) return
    const byName = DEVICES.find((device) => device.name.toLowerCase() === text.toLowerCase())
    navigate(`/devices/${byName ? byName.ip : text}`)
    setQuery('')
  }

  const dotClass = data.status === 'disconnected' || data.status === 'unauthorized' ? 'down' : data.live ? 'on' : 'paused'
  const initials = settings.analyst.split(/\s+/).map((word) => word[0]).join('').slice(0, 2).toUpperCase()

  return (
    <header className="topbar">
      <div className="topbar-group">
        <span className="topbar-label">Capture</span>
        <select className="select" value={filters.session} onChange={(e) => setFilter('session', e.target.value)} aria-label="Capture session" title="Run id of service records, or the flow file name" style={{ maxWidth: 220 }}>
          <option value="all">All sessions</option>
          {data.sessions.map((id) => <option key={id} value={id}>{id}</option>)}
        </select>
        <select className="select" value={filters.range} onChange={(e) => setFilter('range', e.target.value)} aria-label="Time range" title="Counted back from the newest record">
          {TIME_RANGES.map((range) => <option key={range.id} value={range.id}>{range.text}</option>)}
        </select>
        <GlobalFilters />
      </div>
      <div className="topbar-group">
        {data.mode === 'files' ? (
          <Link to="/sources" className="conn" title="Open or remove files">
            <span className="conn-dot files" />
            Files · {imports.flowSets.length} flow file{imports.flowSets.length === 1 ? '' : 's'}, {imports.captures.length} capture{imports.captures.length === 1 ? '' : 's'}
          </Link>
        ) : (
          <>
            <button className="live-toggle" onClick={() => data.setLive(!data.live)} aria-pressed={data.live} title={data.live ? 'Pause updates' : 'Resume updates'}>
              <span className={`live-dot ${dotClass}`} />{data.live ? 'Live' : 'Paused'}
            </button>
            <ConnectionStatus status={data.status} lastUpdated={data.lastUpdated} />
          </>
        )}
      </div>
      <div className="topbar-spacer" />
      <form className="search" onSubmit={search} role="search">
        <Icon name="search" />
        <input className="input" list="known-ips" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search IP or device…" aria-label="Search IP or device" />
        <datalist id="known-ips">
          {DEVICES.map((device) => <option key={device.id} value={device.name}>{device.ip}</option>)}
          {knownIps.map((ip) => <option key={ip} value={ip} />)}
        </datalist>
      </form>
      <NotificationCenter notifications={data.notifications} onRead={data.markNotificationsRead} />
      <div className="profile" title="Analyst name is set in Settings">
        <span className="avatar">{initials}</span>
        <div style={{ lineHeight: 1.2 }}>
          <div>{settings.analyst}</div>
          <div className="faint" style={{ fontSize: 10.5 }}>Analyst</div>
        </div>
      </div>
    </header>
  )
}
