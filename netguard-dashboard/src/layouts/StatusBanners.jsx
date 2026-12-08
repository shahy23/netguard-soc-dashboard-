import { Link } from 'react-router-dom'
import { useNetGuardData } from '../hooks/useNetGuardData'
import { useSettings } from '../hooks/useSettings'

// Explains, on every page, what is wrong with the connection or what is missing.
export default function StatusBanners() {
  const data = useNetGuardData()
  const { update } = useSettings()

  if (data.mode === 'files') {
    if (data.flows.length || data.logs.length) return null
    return (
      <div className="banner info" role="note">
        <strong>File mode.</strong>
        <span>No flow file is open. Open the CSV files the pipeline extracted from the PCAPs, or saved NetGuard records.</span>
        <div className="banner-actions"><Link className="btn small" to="/sources">Open files</Link></div>
      </div>
    )
  }
  if (data.status === 'unauthorized') {
    return (
      <div className="banner error" role="alert">
        <strong>Token rejected.</strong>
        <span>The NetGuard service needs the bearer token set in NETGUARD_TOKEN.</span>
        <div className="banner-actions"><Link className="btn small" to="/settings">Enter token</Link></div>
      </div>
    )
  }
  if (data.status === 'disconnected') {
    return (
      <div className="banner error" role="alert">
        <strong>{data.loadedOnce ? 'Connection lost.' : 'Cannot reach the NetGuard backend.'}</strong>
        <span>
          {data.loadedOnce ? 'Showing the last records received. ' : ''}
          {data.error} Start it with <span className="mono">python -m netguard.service --port 8090</span>.
        </span>
        <div className="banner-actions">
          <button className="btn small" onClick={data.retry}>Retry</button>
          <button className="btn small" onClick={() => update({ mode: 'files' })}>Work from files instead</button>
        </div>
      </div>
    )
  }
  if (data.health && !data.health.ok) {
    return (
      <div className="banner warn" role="status">
        <strong>Backend degraded:</strong>
        <span>{data.health.reason ?? data.health.status}</span>
      </div>
    )
  }
  return null
}
