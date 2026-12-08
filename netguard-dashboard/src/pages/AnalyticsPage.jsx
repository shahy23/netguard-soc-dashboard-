// Analytics: traffic statistics over the loaded flows, broken down by the pipeline's labels.
// Only counts, sums and time buckets; the capture session and time range in the top bar apply.
import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import Panel from '../components/Panel'
import KpiCard from '../components/KpiCard'
import BarList from '../components/BarList'
import DataTable from '../components/DataTable'
import { LabelBadge } from '../components/Badges'
import { EmptyState } from '../components/States'
import { CategoryBarChart, DonutChart, LabelLinesChart, Legend, StackedSeriesChart } from '../charts/Charts'
import { useFilteredData, useFilters } from '../hooks/useFilters'
import { countBy, histogram, labelsIn, labelSeries, sumBy, timeBuckets, topEntries, uniqueCount } from '../utils/stats'
import { labelText } from '../utils/labels'
import { deviceName } from '../utils/devices'
import { portLabel } from '../utils/network'
import { formatBytes, formatDateTime, formatPercent } from '../utils/format'

// Flow duration bands, in milliseconds.
const DURATION_EDGES = [0, 1, 10, 100, 1000, 10000, 60000, Infinity]
const DURATION_NAMES = ['<1 ms', '<10 ms', '<100 ms', '<1 s', '<10 s', '<60 s', '≥60 s']

export default function AnalyticsPage() {
  const { flows, loadedOnce } = useFilteredData()
  const { filters, setFilter } = useFilters()
  const navigate = useNavigate()

  const a = useMemo(() => {
    const malicious = flows.filter((flow) => flow.malicious)
    const attackSeries = labelSeries(labelsIn(malicious))
    const byLabel = countBy(malicious, (flow) => labelText(flow.label))
    const buckets = timeBuckets(flows, attackSeries).rows

    const protocols = new Map()
    for (const flow of flows) {
      const key = flow.proto ?? 'Other'
      const row = protocols.get(key) ?? { proto: key, flows: 0, packets: 0, bytes: null, malicious: 0 }
      row.flows += 1
      row.packets += flow.packets ?? 0
      if (flow.bytes != null) row.bytes = (row.bytes ?? 0) + flow.bytes
      if (flow.malicious) row.malicious += 1
      protocols.set(key, row)
    }

    const labels = new Map()
    for (const flow of flows) {
      const key = labelText(flow.label)
      const row = labels.get(key) ?? { key, label: flow.label, status: flow.status, flows: 0, packets: 0, bytes: null, sources: new Set(), targets: new Set(), first: null, last: null }
      row.flows += 1
      row.packets += flow.packets ?? 0
      if (flow.bytes != null) row.bytes = (row.bytes ?? 0) + flow.bytes
      row.sources.add(flow.srcIp)
      row.targets.add(flow.dstIp)
      if (flow.tsMs != null) {
        row.first = row.first == null ? flow.tsMs : Math.min(row.first, flow.tsMs)
        row.last = row.last == null ? flow.tsMs : Math.max(row.last, flow.tsMs)
      }
      labels.set(key, row)
    }

    const durations = histogram(flows.map((flow) => flow.durationMs), DURATION_EDGES)
    return {
      malicious,
      attackSeries,
      buckets,
      distribution: attackSeries.map((item) => ({ key: item.key, name: item.name, value: byLabel.get(item.name) ?? 0, color: item.color })),
      packets: sumBy(flows, (flow) => flow.packets),
      bytes: sumBy(flows, (flow) => flow.bytes),
      labelCount: labels.size,
      topAttackers: topEntries(countBy(malicious, (flow) => flow.srcIp), 6),
      targetPorts: topEntries(countBy(malicious, (flow) => flow.dstPort), 6),
      durations: durations.map((row, i) => ({ name: DURATION_NAMES[i], value: row.count })),
      hasDurations: flows.some((flow) => flow.durationMs != null),
      protocols: [...protocols.values()],
      labels: [...labels.values()].map((row) => ({ ...row, sources: row.sources.size, targets: row.targets.size })),
      sourcesCount: uniqueCount(flows, (flow) => flow.srcIp),
    }
  }, [flows])

  if (!loadedOnce) return <div className="page"><div className="page-head"><h1>Analytics</h1></div><Panel><EmptyState title="No flows loaded" /></Panel></div>

  const hasBytes = a.bytes != null

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Analytics</h1>
          <p>Session: <span className="mono">{filters.session === 'all' ? 'all sessions' : filters.session}</span>. Change the session and time range in the top bar.</p>
        </div>
      </div>

      <div className="kpis" style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }}>
        <KpiCard label="Flows" value={flows.length} sub={`${a.sourcesCount.toLocaleString()} source IPs`} color="#4c8dff" />
        <KpiCard label="Packets" value={a.packets} color="#4c8dff" />
        <KpiCard label="Bytes" value={a.bytes} format={(v) => formatBytes(v)} sub={hasBytes ? 'forward + backward' : 'not in service records'} color="#a78bfa" />
        <KpiCard label="Malicious flows" value={a.malicious.length} sub={formatPercent(flows.length ? a.malicious.length / flows.length : null, 1)} color="#e05252" />
        <KpiCard label="Labels in the data" value={a.labelCount} sub="as written by the pipeline" color="#22d3ee" />
      </div>

      {!flows.length ? <Panel><EmptyState title="No flows in the current filters" /></Panel> : (
        <>
          <div className="overview-charts">
            <Panel title="Malicious flows over time, by label"
              actions={<Legend items={a.attackSeries.map((item) => ({ key: item.key, color: item.color, text: item.name }))} />}>
              {a.attackSeries.length ? <LabelLinesChart rows={a.buckets} series={a.attackSeries} /> : <p className="muted">No malicious flows in the current filters.</p>}
            </Panel>
            <Panel title="Label distribution" note="Malicious flows">
              <DonutChart centerLabel="malicious flows" rows={a.distribution.filter((row) => row.value)} />
              <div style={{ marginTop: 10 }}>
                <Legend items={a.distribution.map((row) => ({ key: row.key, color: row.color, text: `${row.name} ${formatPercent(row.value / a.malicious.length, 1)}` }))} />
              </div>
            </Panel>
          </div>

          <div className="grid grid-2">
            <Panel title="Benign vs malicious over time" note="Flows per interval"
              actions={<Legend items={[{ key: 'b', color: '#5b6b82', text: 'Benign' }, { key: 'm', color: '#e05252', text: 'Malicious' }, { key: 'u', color: '#3d4a5e', text: 'No label' }]} />}>
              <StackedSeriesChart rows={a.buckets} series={[
                { key: 'benign', name: 'Benign', color: '#5b6b82' },
                { key: 'malicious', name: 'Malicious', color: '#e05252' },
                { key: 'unlabeled', name: 'No label', color: '#3d4a5e' },
              ]} />
            </Panel>
            <Panel title="Traffic volume" note={hasBytes ? 'Bytes per interval, from the flow records' : 'Packets per interval, from the flow records'}>
              <StackedSeriesChart rows={a.buckets} series={[hasBytes ? { key: 'bytes', name: 'Bytes', color: '#a78bfa' } : { key: 'packets', name: 'Packets', color: '#22d3ee' }]} />
            </Panel>
          </div>

          <div className="overview-row">
            <Panel title="Top attacking IPs" note="Malicious flows sent">
              <BarList rows={a.topAttackers.map(([ip, value]) => ({ key: ip, name: deviceName(ip), sub: ip, value, color: '#e05252' }))} onSelect={(row) => navigate(`/devices/${row.key}`)} emptyText="No malicious flows" />
            </Panel>
            <Panel title="Most targeted ports" note="Destination port of malicious flows">
              <BarList rows={a.targetPorts.map(([port, value]) => ({ key: String(port), name: portLabel(port), value, color: '#d9a13b' }))} emptyText="No malicious flows" />
            </Panel>
            <Panel title="Flow duration" note="All flows in the filters">
              {a.hasDurations ? <CategoryBarChart rows={a.durations} height={180} /> : <p className="muted">This source has no flow durations.</p>}
            </Panel>
          </div>

          <Panel title="Labels" note="Every label in the data, exactly as written. Click one to see its flows.">
            <DataTable
              columns={[
                { key: 'key', header: 'Label', render: (r) => <LabelBadge label={r.label} /> },
                { key: 'status', header: 'Counted as', render: (r) => <span className="muted">{r.status === 'unlabeled' ? 'No label' : r.status}</span> },
                { key: 'flows', header: 'Flows', align: 'right', render: (r) => r.flows.toLocaleString() },
                { key: 'share', header: 'Share', align: 'right', sortValue: (r) => r.flows, render: (r) => formatPercent(r.flows / flows.length, 1) },
                { key: 'packets', header: 'Packets', align: 'right', render: (r) => r.packets.toLocaleString() },
                ...(hasBytes ? [{ key: 'bytes', header: 'Bytes', align: 'right', render: (r) => formatBytes(r.bytes) }] : []),
                { key: 'sources', header: 'Sources', align: 'right' },
                { key: 'targets', header: 'Destinations', align: 'right' },
                { key: 'first', header: 'First seen', render: (r) => <span className="mono">{formatDateTime(r.first)}</span> },
                { key: 'last', header: 'Last seen', render: (r) => <span className="mono">{formatDateTime(r.last)}</span> },
              ]}
              rows={a.labels}
              rowKey={(r) => r.key}
              onRowClick={(r) => { setFilter('label', r.key); navigate('/traffic') }}
              initialSort={{ key: 'flows', dir: 'desc' }}
            />
          </Panel>

          <Panel title="Protocol statistics">
            <DataTable
              columns={[
                { key: 'proto', header: 'Protocol', render: (p) => <span className="mono">{p.proto}</span> },
                { key: 'flows', header: 'Flows', align: 'right', render: (p) => p.flows.toLocaleString() },
                { key: 'share', header: 'Share', align: 'right', sortValue: (p) => p.flows, render: (p) => formatPercent(p.flows / flows.length, 1) },
                { key: 'packets', header: 'Packets', align: 'right', render: (p) => p.packets.toLocaleString() },
                ...(hasBytes ? [{ key: 'bytes', header: 'Bytes', align: 'right', render: (p) => formatBytes(p.bytes) }] : []),
                { key: 'malicious', header: 'Malicious flows', align: 'right', render: (p) => <span style={p.malicious ? { color: 'var(--high)' } : undefined}>{p.malicious.toLocaleString()}</span> },
              ]}
              rows={a.protocols}
              rowKey={(p) => p.proto}
              initialSort={{ key: 'flows', dir: 'desc' }}
            />
          </Panel>
        </>
      )}
    </div>
  )
}

