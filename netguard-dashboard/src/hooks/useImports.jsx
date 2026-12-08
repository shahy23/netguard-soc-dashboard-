// Files the analyst opened in the browser: flow CSVs, saved NetGuard records, and PCAP captures.
// They stay in memory for this tab only; reloading the page means opening them again.
import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { parseFlowCsv } from '../importers/flowCsv'
import { parseRecordsFile } from '../importers/records'
import { conversationKey, parsePcap } from '../importers/pcap'

const ImportsContext = createContext(null)

let counter = 0
function nextId(prefix) {
  counter += 1
  return `${prefix}${counter}`
}

function kindOf(file) {
  const name = file.name.toLowerCase()
  if (/\.(pcap|pcapng|cap|dmp)$/.test(name)) return 'pcap'
  if (name.endsWith('.csv')) return 'csv'
  if (/\.(json|jsonl|ndjson)$/.test(name)) return 'records'
  return null
}

export const ACCEPT = '.csv,.json,.jsonl,.ndjson,.pcap,.pcapng,.cap'

export function ImportsProvider({ children }) {
  const [flowSets, setFlowSets] = useState([])
  const [captures, setCaptures] = useState([])
  const [busy, setBusy] = useState([])
  const [errors, setErrors] = useState([])

  const addFiles = useCallback(async (fileList) => {
    const files = [...fileList]
    setBusy((current) => [...current, ...files.map((file) => file.name)])
    for (const file of files) {
      // Let the browser paint the "reading" state before a long parse.
      await new Promise((resolve) => setTimeout(resolve, 0))
      try {
        const kind = kindOf(file)
        if (kind === 'pcap') {
          const id = nextId('cap')
          const result = parsePcap(await file.arrayBuffer(), file.name, id)
          setCaptures((current) => [...current, { id, name: file.name, size: file.size, loadedAt: Date.now(), ...result }])
        } else if (kind === 'csv') {
          const result = parseFlowCsv(await file.text(), file.name)
          setFlowSets((current) => [...current, { id: nextId('csv'), kind: 'csv', name: file.name, size: file.size, loadedAt: Date.now(), logs: [], ...result }])
        } else if (kind === 'records') {
          const result = parseRecordsFile(await file.text(), file.name)
          setFlowSets((current) => [...current, { id: nextId('rec'), kind: 'records', name: file.name, size: file.size, loadedAt: Date.now(), ...result }])
        } else {
          throw new Error(`${file.name}: unsupported file type. Use .csv (flows), .json / .jsonl (NetGuard records) or .pcap / .pcapng.`)
        }
      } catch (error) {
        setErrors((current) => [...current, { id: nextId('err'), name: file.name, message: error.message }])
      } finally {
        setBusy((current) => {
          const index = current.indexOf(file.name)
          return index < 0 ? current : [...current.slice(0, index), ...current.slice(index + 1)]
        })
      }
    }
  }, [])

  // Packets of every opened capture, by conversation (both directions share a key).
  const packetIndex = useMemo(() => {
    const index = new Map()
    for (const capture of captures) {
      for (const packet of capture.packets) {
        if (!packet.srcIp) continue
        const key = conversationKey(packet.proto, packet.srcIp, packet.srcPort, packet.dstIp, packet.dstPort)
        const list = index.get(key)
        if (list) list.push(packet)
        else index.set(key, [packet])
      }
    }
    return index
  }, [captures])

  const value = useMemo(() => ({
    flowSets,
    captures,
    packetIndex,
    busy,
    errors,
    addFiles,
    removeFlowSet: (id) => setFlowSets((current) => current.filter((set) => set.id !== id)),
    removeCapture: (id) => setCaptures((current) => current.filter((capture) => capture.id !== id)),
    dismissError: (id) => setErrors((current) => current.filter((error) => error.id !== id)),
    // Changes whenever the set of flow files changes, so the data layer reloads.
    flowKey: flowSets.map((set) => set.id).join(','),
  }), [flowSets, captures, packetIndex, busy, errors, addFiles])

  return <ImportsContext.Provider value={value}>{children}</ImportsContext.Provider>
}

export function useImports() {
  return useContext(ImportsContext)
}

// Packets in the opened captures that belong to the same conversation as a flow.
export function packetsOfFlow(packetIndex, flow) {
  if (!flow?.proto || !flow.srcIp || !flow.dstIp) return []
  return packetIndex.get(conversationKey(flow.proto, flow.srcIp, flow.srcPort, flow.dstIp, flow.dstPort)) ?? []
}
