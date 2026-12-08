// SOC command center: the state of the network at a glance. Every number is a count or sum
// over the flows currently loaded (after the global filters), using the pipeline's labels.
import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import Panel from '../components/Panel'
import KpiCard, { KpiSkeleton } from '../components/KpiCard'
import BarList from '../components/BarList'
import { LabelBadge, LabelDot, SeverityBadge } from '../components/Badges'
import { EmptyState, SkeletonBlock } from '../components/States'
import { TrafficOverTimeChart, FlowsByLabelChart, DonutChart, Legend } from '../charts/Charts'
import { useFilteredData } from '../hooks/useFilters'
import { countBy, labelsIn, labelSeries, timeBuckets, topEntries, uniqueCount, sumBy } from '../utils/stats'
import { labelColor, labelText } from '../utils/labels'
import { deviceName } from '../utils/devices'
import { formatBytes, formatPercent, formatTime, formatAgo } from '../utils/format'

const ACTIVE_WINDOW_MS = 10 * 60000
const PROTO_COLORS = { TCP: '#4c8dff', UDP: '#22d3ee', ICMP: '#f2c063' }

export default function OverviewPage() {
  const { flows, alerts, status, loadedOnce, newestMs, mode } = useFilteredData()
  const navigate = useNavigate()

  const stats = useMemo(() => {
    const malicious = flows.filter((flow) => flow.malicious)
    const benign = flows.filter((flow) => flow.status === 'benign').length
    const unlabeled = flows.filter((flow) => flow.status === 'unlabeled').length
    const series = labelSeries(labelsIn(flows))
    const attackLabels = labelsIn(malicious)
    const lastSeenByIp = new Map()
    for (const flow of flows) {
      for (const ip of [flow.srcIp, flow.dstIp]) {
        if (ip && flow.tsMs != null) lastSeenByIp.set(ip, Math.max(lastSeenByIp.get(ip) ?? 0, flow.tsMs))
      }
    }
    return {
      malicious,
      benign,
      unlabeled,
      series,
      attackLabels,
      buckets: timeBuckets(flows, series).rows,
      packets: sumBy(flows, (flow) => flow.packets),
      bytes: sumBy(flows, (flow) => flow.bytes),
      benignShare: flows.length ? benign / flows.length : null,
      maliciousShare: flows.length ? malicious.length / flows.length : null,
      active: alerts.filter((alert) => newestMs != null && alert.lastSeenMs >= newestMs - ACTIVE_WINDOW_MS).length,
      sources: uniqueCount(flows, (flow) => flow.srcIp),
      targets: uniqueCount(flows, (flow) => flow.dstIp),
      byLabel: countBy(malicious, (flow) => labelText(flow.label)),
      topAttackers: topEntries(countBy(malicious, (flow) => flow.srcIp), 6),
      topTargets: topEntries(countBy(malicious, (flow) => flow.dstIp), 6),
      protocols: [...countBy(flows, (flow) => flow.proto ?? 'Other').entries()],
      latestAlerts: [...alerts].sort((a, b) => (b.lastSeenMs ?? 0) - (a.lastSeenMs ?? 0)).slice(0, 6),
      latestSuspicious: malicious.slice(-8).reverse(),
      activeDevices: [...lastSeenByIp.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8),
    }
  }, [flows, alerts, newestMs])

  if (!loadedOnce) {
    return (
      <div className="page">
        <div className="page-head"><div><h1>Overview</h1><p>SOC command center</p></div></div>
        <div className="kpis">{Array.from({ length: 8 }, (_, i) => <KpiSkeleton key={i} />)}</div>
        {status === 'loading' ? (
          <div className="overview-charts"><SkeletonBlock height={280} /><SkeletonBlock height={280} /></div>
        ) : (
          <Panel><EmptyState title="No flows loaded">The backend has not answered yet. See the message at the top of the page.</EmptyState></Panel>
        )}
      </div>
    )
  }

  const latestAlert = stats.latestAlerts[0]

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Overview</h1>
          <p>
            {flows.length.toLocaleString()} flows {mode === 'files' ? 'from the opened files' : 'from the NetGuard service'}
            {newestMs ? `, newest at ${formatTime(newestMs)}` : ''}.
            {latestAlert && <> Most recent alert: <strong style={{ color: labelColor(latestAlert.label) }}>{labelText(latestAlert.label)}</strong> from {deviceName(latestAlert.srcIp)}.</>}
          </p>
        </div>
      </div>

      <div className="kpis">
        <KpiCard label="Total network flows" value={flows.length} color="#4c8dff" />
        <KpiCard label="Total packets" value={stats.packets} sub={stats.bytes != null ? `${formatBytes(stats.bytes)} in flow records` : 'forward + backward, from flow records'} color="#4c8dff" />
        <KpiCard label="Total alerts" value={alerts.length} sub={`${stats.malicious.length.toLocaleString()} malicious flows grouped`} color="#e05252" danger={alerts.length > 0} />
        <KpiCard label="Active alerts" value={stats.active} sub="seen in the last 10 minutes of data" color="#e05252" danger={stats.active > 0} />
        <KpiCard label="Benign traffic" value={stats.benignShare == null ? null : stats.benignShare * 100} format={(v) => `${v.toFixed(1)}%`} sub={stats.unlabeled ? `${stats.unlabeled.toLocaleString()} flows have no label` : undefined} color="#5b6b82" />
        <KpiCard label="Malicious traffic" value={stats.maliciousShare == null ? null : stats.maliciousShare * 100} format={(v) => `${v.toFixed(1)}%`} color="#d9a13b" />
        <KpiCard label="Unique source IPs" value={stats.sources} color="#22d3ee" />
        <KpiCard label="Unique destination IPs" value={stats.targets} color="#22d3ee" />
      </div>

      {!flows.length ? (
        <Panel><EmptyState title="No flows in the current filters">Widen the time range or clear the global filters.</EmptyState></Panel>
      ) : (
        <>
          <div className="overview-charts">
            <Panel title="Network traffic over time" note="Flows started in each interval">
              <TrafficOverTimeChart rows={stats.buckets} />
            </Panel>
            <Panel title="Benign vs malicious" note="Share of flows, from the pipeline's labels">
              <DonutChart centerLabel="flows" rows={[
                { key: 'benign', name: 'Benign', value: stats.benign, color: '#5b6b82' },
                { key: 'malicious', name: 'Malicious', value: stats.malicious.length, color: '#e05252' },
                { key: 'unlabeled', name: 'No label', value: stats.unlabeled, color: '#3d4a5e' },
              ].filter((row) => row.value)} />
              <Legend items={[
                { key: 'b', color: '#5b6b82', text: `Benign ${formatPercent(stats.benignShare, 1)}` },
                { key: 'm', color: '#e05252', text: `Malicious ${formatPercent(stats.maliciousShare, 1)}` },
                ...(stats.unlabeled ? [{ key: 'u', color: '#3d4a5e', text: `No label ${formatPercent(stats.unlabeled / flows.length, 1)}` }] : []),
              ]} />
            </Panel>
          </div>

          <div className="overview-charts">
            <Panel title="Flows over time by label" actions={<Legend items={stats.series.map((item) => ({ key: item.key, color: item.color, text: item.name }))} />}>
              <FlowsByLabelChart rows={stats.buckets} series={stats.series} />
            </Panel>
            <Panel title="Attack labels" note="Malicious flows by label">
              <DonutChart centerLabel="malicious flows" rows={stats.attackLabels.map((label) => ({ key: labelText(label), name: labelText(label), value: stats.byLabel.get(labelText(label)) ?? 0, color: labelColor(label) }))} />
              <Legend items={stats.attackLabels.map((label) => ({ key: labelText(label), color: labelColor(label), text: `${labelText(label)} ${(stats.byLabel.get(labelText(label)) ?? 0).toLocaleString()}` }))} />
            </Panel>
          </div>

          <div className="overview-row">
            <Panel title="Top attacking IPs" note="Malicious flows sent">
              <BarList rows={stats.topAttackers.map(([ip, value]) => ({ key: ip, name: deviceName(ip), sub: ip, value, color: '#e05252' }))}
                onSelect={(row) => navigate(`/devices/${row.key}`)} emptyText="No malicious flows" />
            </Panel>
            <Panel title="Most targeted IPs" note="Malicious flows received">
              <BarList rows={stats.topTargets.map(([ip, value]) => ({ key: ip, name: deviceName(ip), sub: ip, value, color: '#d9a13b' }))}
                onSelect={(row) => navigate(`/devices/${row.key}`)} emptyText="No malicious flows" />
            </Panel>
            <Panel title="Protocols" note="All flows">
              <DonutChart height={170} centerLabel="flows" rows={stats.protocols.map(([name, value]) => ({ key: name, name, value, color: PROTO_COLORS[name] ?? '#8b97aa' }))} />
              <Legend items={stats.protocols.map(([name, value]) => ({ key: name, color: PROTO_COLORS[name] ?? '#8b97aa', text: `${name} ${value.toLocaleString()}` }))} />
            </Panel>
          </div>
        </>
      )}

      <div className="activity">
        <Panel title="Latest alerts" actions={<button className="btn small" onClick={() => navigate('/alerts')}>All alerts</button>}>
          {stats.latestAlerts.length === 0 ? <p className="muted">No alerts in the current filters.</p> : (
            <div className="timeline">
              <AnimatePresence initial={false}>
                {stats.latestAlerts.map((alert) => (
                  <motion.div key={`${alert.id}-${alert.flows.length}`} layout className="timeline-item" style={{ cursor: 'pointer', gridTemplateColumns: '64px 1fr auto' }}
                    initial={{ opacity: 0, backgroundColor: 'rgba(224,82,82,0.25)' }} animate={{ opacity: 1, backgroundColor: 'rgba(224,82,82,0)' }} transition={{ duration: 1.2 }}
                    onClick={() => navigate(`/alerts?alert=${alert.id}`)}>
                    <span className="timeline-time">{formatTime(alert.lastSeenMs)}</span>
                    <span style={{ minWidth: 0 }}>
                      <LabelBadge label={alert.label} />{' '}
                      <span className="muted">{deviceName(alert.srcIp)} → {deviceName(alert.dstIp)}</span>
                    </span>
                    {alert.severity ? <SeverityBadge severity={alert.severity} /> : <span className="muted num">{alert.flows.length}</span>}
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </Panel>
        <Panel title="Latest malicious flows" actions={<button className="btn small" onClick={() => navigate('/traffic')}>Hunt</button>}>
          {stats.latestSuspicious.length === 0 ? <p className="muted">No malicious flows in the current filters.</p> : (
            <div className="timeline">
              {stats.latestSuspicious.map((flow) => (
                <div key={flow.id} className="timeline-item" style={{ cursor: 'pointer', gridTemplateColumns: '64px 14px 1fr' }} onClick={() => navigate(`/traffic?flow=${encodeURIComponent(flow.id)}`)}>
                  <span className="timeline-time">{formatTime(flow.tsMs)}</span>
                  <LabelDot label={flow.label} />
                  <span className="mono" style={{ fontSize: 11.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {flow.srcIp} → {flow.dstIp}:{flow.dstPort ?? '–'} <span className="muted">{labelText(flow.label)}</span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </Panel>
        <Panel title="Recently active devices">
          <div className="timeline">
            {stats.activeDevices.map(([ip, ms]) => (
              <div key={ip} className="timeline-item" style={{ cursor: 'pointer', gridTemplateColumns: '1fr auto' }} onClick={() => navigate(`/devices/${ip}`)}>
                <span>{deviceName(ip)} <span className="mono muted">{ip}</span></span>
                <span className="muted num">{formatAgo(ms, newestMs)}</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  )
}
