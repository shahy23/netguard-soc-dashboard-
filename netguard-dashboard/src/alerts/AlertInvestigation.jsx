// Investigation panel for one alert group: summary, timeline, its flows, and a drill
// down into any flow.
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { LabelBadge, SeverityBadge } from '../components/Badges'
import DataTable from '../components/DataTable'
import FlowDetails from '../components/FlowDetails'
import IpCell from '../components/IpCell'
import { flowColumns } from '../components/flowColumns'
import { MiniTimelineChart } from '../charts/Charts'
import { timeBuckets } from '../utils/stats'
import { labelColor, labelText } from '../utils/labels'
import { portLabel } from '../utils/network'
import { formatBytes, formatDateTime, formatDuration } from '../utils/format'
import { GAPS } from '../api'

export default function AlertInvestigation({ alert, allFlows, alerts }) {
  const [flowId, setFlowId] = useState(null)
  const flow = flowId ? allFlows.find((item) => item.id === flowId) : null
  const timeline = useMemo(() => timeBuckets(alert.flows, [], 60).rows, [alert.flows])

  if (flow) {
    return (
      <>
        <button className="btn small" onClick={() => setFlowId(null)} style={{ alignSelf: 'flex-start' }}>← Back to {alert.id}</button>
        <FlowDetails flow={flow} allFlows={allFlows} alerts={alerts} onSelectFlow={(item) => setFlowId(item.id)} />
      </>
    )
  }

  return (
    <>
      <div className="chip-row" style={{ alignItems: 'center' }}>
        {alert.severity && <SeverityBadge severity={alert.severity} />}
        <LabelBadge label={alert.label} />
        <span className="badge status-badge">{alert.status}</span>
        <span className="muted">Label as written by the pipeline</span>
      </div>

      <div className="drawer-section">
        <h3>Summary</h3>
        <div className="kv">
          <div className="k">Source</div><div className="v"><IpCell ip={alert.srcIp} /></div>
          <div className="k">Destination</div><div className="v"><IpCell ip={alert.dstIp} /></div>
          <div className="k">Destination port{alert.ports.length > 1 ? 's' : ''}</div>
          <div className="v mono">{alert.ports.length === 1 ? portLabel(alert.ports[0]) : alert.ports.length <= 12 ? alert.ports.join(', ') : `${alert.ports.length} different ports (${alert.ports.slice(0, 6).join(', ')} …)`}</div>
          <div className="k">Severity</div><div className="v">{alert.severity ? <SeverityBadge severity={alert.severity} /> : <span className="muted">{GAPS.severity.text}</span>}</div>
          <div className="k">Associated flows</div><div className="v num">{alert.flows.length.toLocaleString()}</div>
          <div className="k">Packets</div><div className="v num">{alert.packets?.toLocaleString() ?? '–'}</div>
          <div className="k">Bytes</div><div className="v num">{alert.bytes != null ? formatBytes(alert.bytes) : <span className="muted">Not in this source</span>}</div>
          <div className="k">First seen</div><div className="v">{formatDateTime(alert.firstSeenMs)}</div>
          <div className="k">Last seen</div><div className="v">{formatDateTime(alert.lastSeenMs)}</div>
          <div className="k">Active for</div><div className="v">{alert.firstSeenMs != null ? formatDuration(alert.lastSeenMs - alert.firstSeenMs) : '–'}</div>
          <div className="k">Session / file</div><div className="v mono">{alert.sessions.join(', ')}</div>
        </div>
      </div>

      <div className="drawer-section">
        <h3>Timeline</h3>
        <MiniTimelineChart rows={timeline} color={labelColor(alert.label)} />
      </div>

      <div className="drawer-section">
        <h3>Status</h3>
        <div className="chip-row">
          <button className="btn small" disabled title={GAPS.alertStatus.text}>Acknowledge</button>
          <button className="btn small" disabled title={GAPS.alertStatus.text}>Close alert</button>
          <Link className="btn small" to={`/traffic?src=${alert.srcIp}&dst=${alert.dstIp}&label=${encodeURIComponent(labelText(alert.label))}`}>Hunt these flows</Link>
          <Link className="btn small" to={`/devices/${alert.srcIp}`}>Source device</Link>
        </div>
        <p className="note" style={{ marginTop: 8 }}>
          {GAPS.alertStatus.text} The dashboard groups the flows the pipeline marked malicious; it does not create alerts of its own.
        </p>
      </div>

      <div className="drawer-section">
        <h3>Associated flows ({alert.flows.length})</h3>
        <DataTable
          columns={flowColumns({ compact: true, withBytes: alert.bytes != null }).filter((column) => column.key !== 'label' && column.key !== 'status')}
          rows={alert.flows}
          rowKey={(item) => item.id}
          onRowClick={(item) => setFlowId(item.id)}
          initialSort={{ key: 'tsMs', dir: 'desc' }}
          pageSize={25}
        />
      </div>
    </>
  )
}
