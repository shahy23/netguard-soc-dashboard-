// Network Map: the real lab topology, devices coloured by their active alerts,
// and the communication between them (attack paths animated).
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Background, ConnectionMode, Controls, ReactFlow } from '@xyflow/react'
import { useReducedMotion } from 'framer-motion'
import Panel from '../components/Panel'
import { EmptyState } from '../components/States'
import { nodeTypes } from '../network-map/nodeTypes'
import { buildGraph } from '../network-map/buildGraph'
import { useFilteredData } from '../hooks/useFilters'
import { labelColor, labelText } from '../utils/labels'
import { labelsIn } from '../utils/stats'

export default function NetworkMapPage() {
  const { flows, alerts, newestMs, loadedOnce } = useFilteredData()
  const [showBenign, setShowBenign] = useState(true)
  const navigate = useNavigate()
  const reduce = useReducedMotion()

  const attackLabels = useMemo(() => labelsIn(flows.filter((flow) => flow.malicious)), [flows])
  const graph = useMemo(() => {
    const built = buildGraph({ flows, alerts, newestMs, showBenign })
    if (reduce) built.edges = built.edges.map((edge) => ({ ...edge, animated: false }))
    return built
  }, [flows, alerts, newestMs, showBenign, reduce])

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Network Map</h1>
          <p>The NetGuard lab from its docker-compose file. Devices light up while they are part of an alert seen in the last 10 minutes of data; red or amber follows the records&apos; severity.</p>
        </div>
        <div className="page-head-actions">
          <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <input type="checkbox" checked={showBenign} onChange={(e) => setShowBenign(e.target.checked)} style={{ accentColor: 'var(--accent)' }} /> Show benign communication
          </label>
        </div>
      </div>
      <Panel className="map-panel">
        {!loadedOnce && <div style={{ position: 'absolute', top: 12, left: 12, zIndex: 5 }} className="note">No records loaded yet: devices show the topology only.</div>}
        <ReactFlow
          nodes={graph.nodes}
          edges={graph.edges}
          nodeTypes={nodeTypes}
          connectionMode={ConnectionMode.Loose}
          fitView
          fitViewOptions={{ padding: 0.12 }}
          minZoom={0.3}
          maxZoom={2}
          nodesConnectable={false}
          proOptions={{ hideAttribution: true }}
          onNodeClick={(_, node) => { if (node.type === 'device') navigate(`/devices/${node.data.ip}`) }}
        >
          <Background color="#263043" gap={22} size={1.2} />
          <Controls showInteractive={false} />
        </ReactFlow>
        <div className="map-legend">
          <span><span className="line" style={{ borderColor: '#3a4558' }} />Physical link</span>
          <span><span className="line dashed" style={{ borderColor: '#4c8dff' }} />Benign communication</span>
          {attackLabels.map((label) => (
            <span key={labelText(label)}><span className="line" style={{ borderColor: labelColor(label) }} />{labelText(label)}</span>
          ))}
          {attackLabels.length > 0 && <span className="muted">Moving line = seen in the last 10 minutes</span>}
        </div>
      </Panel>
      {graph.outside.length > 0 && (
        <Panel title="Addresses outside the lab topology">
          <p className="muted">
            {graph.outside.length.toLocaleString()} IPs appear in flows but are not in the lab file, so they are not drawn:{' '}
            <span className="mono">{graph.outside.slice(0, 40).join(', ')}{graph.outside.length > 40 ? ' …' : ''}</span>
          </p>
          <p className="muted" style={{ marginTop: 6 }}>Their traffic is still on the Devices, Alerts and Traffic pages.</p>
        </Panel>
      )}
      {loadedOnce && !flows.length && <Panel><EmptyState title="No flows in the current filters">The map shows the topology without communication.</EmptyState></Panel>}
    </div>
  )
}
