// Network Traffic (Hunt): every flow, benign included, with filters and a detail panel.
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import Panel from '../components/Panel'
import DataTable from '../components/DataTable'
import Drawer from '../components/Drawer'
import FlowDetails from '../components/FlowDetails'
import { LabelBadge } from '../components/Badges'
import { EmptyState, SkeletonBlock } from '../components/States'
import { flowColumns, flowIdText } from '../components/flowColumns'
import { useFilteredData } from '../hooks/useFilters'
import { labelText } from '../utils/labels'
import { labelsIn } from '../utils/stats'
import { deviceName } from '../utils/devices'

export default function TrafficPage() {
  const { flows, alerts, loadedOnce, status } = useFilteredData()
  const [params, setParams] = useSearchParams()
  const [ip, setIp] = useState(() => params.get('ip') ?? '')
  const [src, setSrc] = useState(() => params.get('src') ?? '')
  const [dst, setDst] = useState(() => params.get('dst') ?? '')
  const [port, setPort] = useState('')
  const [proto, setProto] = useState('all')
  const [label, setLabel] = useState(() => params.get('label') ?? 'all')
  const [flowStatus, setFlowStatus] = useState('all')
  const labels = useMemo(() => labelsIn(flows), [flows])
  const protocols = useMemo(() => [...new Set(flows.map((flow) => flow.proto).filter(Boolean))].sort(), [flows])
  const withBytes = useMemo(() => flows.some((flow) => flow.bytes != null), [flows])

  const flowId = params.get('flow')
  const selected = flowId ? flows.find((flow) => flow.id === flowId) ?? null : null

  const visible = useMemo(() => flows.filter((flow) =>
    (!ip || flow.srcIp?.includes(ip.trim()) || flow.dstIp?.includes(ip.trim()))
    && (!src || flow.srcIp?.includes(src.trim()))
    && (!dst || flow.dstIp?.includes(dst.trim()))
    && (!port || String(flow.dstPort) === port.trim() || String(flow.srcPort) === port.trim())
    && (proto === 'all' || flow.proto === proto)
    && (label === 'all' || labelText(flow.label) === label)
    && (flowStatus === 'all' || flow.status === flowStatus)), [flows, ip, src, dst, port, proto, label, flowStatus])

  function openFlow(flow) {
    const next = new URLSearchParams(params)
    if (flow) next.set('flow', flow.id)
    else next.delete('flow')
    setParams(next)
  }

  function clear() {
    setIp(''); setSrc(''); setDst(''); setPort(''); setProto('all'); setLabel('all'); setFlowStatus('all')
    setParams({})
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Network Traffic</h1>
          <p>Every extracted flow, benign included, with the label the pipeline gave it. Click a flow for its details and packets.</p>
        </div>
      </div>

      <Panel>
        <div className="filters">
          <label className="field">IP (either side)<input className="input" value={ip} onChange={(e) => setIp(e.target.value)} placeholder="10.10.10.11" style={{ width: 130 }} /></label>
          <label className="field">Source IP<input className="input" value={src} onChange={(e) => setSrc(e.target.value)} style={{ width: 120 }} /></label>
          <label className="field">Destination IP<input className="input" value={dst} onChange={(e) => setDst(e.target.value)} style={{ width: 120 }} /></label>
          <label className="field">Port<input className="input" value={port} onChange={(e) => setPort(e.target.value)} placeholder="443" style={{ width: 80 }} /></label>
          <label className="field">Protocol
            <select className="select" value={proto} onChange={(e) => setProto(e.target.value)}>
              <option value="all">All</option>
              {protocols.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="field">Label
            <select className="select" value={label} onChange={(e) => setLabel(e.target.value)} style={{ maxWidth: 180 }}>
              <option value="all">All labels</option>
              {labels.map((item) => <option key={labelText(item)} value={labelText(item)}>{labelText(item)}</option>)}
            </select>
          </label>
          <label className="field">Status
            <select className="select" value={flowStatus} onChange={(e) => setFlowStatus(e.target.value)}>
              <option value="all">All</option><option value="malicious">Malicious</option><option value="benign">Benign</option><option value="unlabeled">Unlabeled</option>
            </select>
          </label>
          <button className="btn small" onClick={clear} style={{ marginBottom: 2 }}>Clear</button>
          <span className="result-count">{visible.length.toLocaleString()} of {flows.length.toLocaleString()} flows</span>
        </div>
      </Panel>

      <Panel flush>
        <div style={{ padding: '4px 6px 10px' }}>
          {!loadedOnce ? (status === 'loading' ? <SkeletonBlock height={420} /> : <EmptyState title="No flows loaded" />) : (
            <DataTable
              columns={flowColumns({ withBytes })}
              rows={visible}
              rowKey={(flow) => flow.id}
              selectedKey={selected?.id}
              onRowClick={openFlow}
              initialSort={{ key: 'tsMs', dir: 'desc' }}
              pageSize={50}
              emptyTitle="No flows match"
              emptyText="Clear a filter or widen the time range in the top bar."
            />
          )}
        </div>
      </Panel>

      <AnimatePresence>
        {selected && (
          <Drawer key={selected.id} title={<>Flow <span className="mono">{flowIdText(selected)}</span> <LabelBadge label={selected.label} /></>}
            subtitle={`${deviceName(selected.srcIp)} → ${deviceName(selected.dstIp)}`} onClose={() => openFlow(null)}>
            <FlowDetails flow={selected} allFlows={flows} alerts={alerts} onSelectFlow={openFlow} />
          </Drawer>
        )}
      </AnimatePresence>
    </div>
  )
}
