// Loads flows and logs once, then (live backend only) polls for new ones while Live is on.
// The backend has no push channel, so "live" means GET /api/events?after=<last sequence>.
// In file mode the data are the flow files opened in the browser and nothing is polled.
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { createSource } from '../api'
import { alertKey } from '../utils/alerts'
import { useSettings } from './useSettings'
import { useImports } from './useImports'

const MAX_FLOWS = 20000
const MAX_LOGS = 5000

function initialState() {
  return {
    status: 'loading', // loading | connected | files | disconnected | unauthorized
    error: null,
    loadedOnce: false,
    flows: [],
    logs: [],
    summary: null,
    health: null,
    lastUpdated: null,
    maxSeq: 0,
    freshIds: new Set(),
    notifications: [],
  }
}

function mergeById(existing, incoming, limit) {
  if (!incoming.length) return existing
  const seen = new Set(existing.map((item) => item.id))
  const added = incoming.filter((item) => !seen.has(item.id))
  if (!added.length) return existing
  const merged = [...existing, ...added].sort((a, b) => a.tsMs - b.tsMs)
  return merged.length > limit ? merged.slice(merged.length - limit) : merged
}

function reducer(state, action) {
  switch (action.type) {
    case 'reloading':
      return { ...initialState() }
    case 'loaded':
      return {
        ...state,
        status: action.mode === 'files' ? 'files' : 'connected',
        error: null,
        loadedOnce: true,
        flows: action.flows,
        logs: action.logs,
        summary: action.summary,
        health: action.health,
        lastUpdated: Date.now(),
        maxSeq: action.maxSeq,
      }
    case 'failed':
      return { ...state, status: action.error?.kind === 'unauthorized' ? 'unauthorized' : 'disconnected', error: action.error?.message ?? String(action.error) }
    case 'appended': {
      const { flows: newFlows, logs: newLogs } = action
      const knownFlowIds = new Set(state.flows.map((flow) => flow.id))
      const freshMalicious = newFlows.filter((flow) => flow.malicious && !knownFlowIds.has(flow.id))
      const notifications = state.notifications.map((item) => ({ ...item }))
      for (const flow of freshMalicious) {
        const key = alertKey(flow)
        const open = notifications.find((item) => item.key === key && !item.read)
        if (open) {
          open.count += 1
          open.tsMs = Math.max(open.tsMs, flow.tsMs)
        } else {
          notifications.unshift({ id: `${key}|${flow.id}`, key, label: flow.label, srcIp: flow.srcIp, dstIp: flow.dstIp, count: 1, tsMs: flow.tsMs, read: false })
        }
      }
      return {
        ...state,
        status: 'connected',
        error: null,
        flows: mergeById(state.flows, newFlows, MAX_FLOWS),
        logs: mergeById(state.logs, newLogs, MAX_LOGS),
        summary: action.summary ?? state.summary,
        lastUpdated: Date.now(),
        maxSeq: Math.max(state.maxSeq, action.maxSeq ?? 0),
        freshIds: new Set(freshMalicious.map((flow) => flow.id)),
        notifications: notifications.slice(0, 30),
      }
    }
    case 'readNotifications':
      return { ...state, notifications: state.notifications.map((item) => ({ ...item, read: true })) }
    default:
      return state
  }
}

const DataContext = createContext(null)

export function DataProvider({ children }) {
  const { settings } = useSettings()
  const { flowSets } = useImports()
  // App.jsx remounts this provider when the mode, token or opened flow files change,
  // so the source is made once per mount.
  const [source] = useState(() => createSource({ mode: settings.mode, token: settings.token, flowSets }))
  const [state, dispatch] = useReducer(reducer, undefined, initialState)
  const [attempt, setAttempt] = useState(0)
  const [live, setLive] = useState(true)
  const maxSeqRef = useRef(0)

  useEffect(() => {
    maxSeqRef.current = state.maxSeq
  }, [state.maxSeq])

  // First load, and again on Retry.
  useEffect(() => {
    let cancelled = false
    source.load()
      .then((result) => { if (!cancelled) dispatch({ type: 'loaded', mode: source.mode, ...result }) })
      .catch((error) => { if (!cancelled) dispatch({ type: 'failed', error }) })
    return () => { cancelled = true }
  }, [source, attempt])

  // While the first load has not worked, try again every 10 s (only when Live is on).
  useEffect(() => {
    if (!source.polls || state.loadedOnce || state.status === 'loading' || !live) return undefined
    const timer = setTimeout(() => setAttempt((n) => n + 1), 10000)
    return () => clearTimeout(timer)
  }, [source, state.loadedOnce, state.status, live, attempt])

  // Polling for new records.
  useEffect(() => {
    if (!source.polls || !live || !state.loadedOnce) return undefined
    let busy = false
    const timer = setInterval(async () => {
      if (busy || document.hidden) return
      busy = true
      try {
        const result = await source.poll(maxSeqRef.current)
        dispatch({ type: 'appended', ...result })
      } catch (error) {
        dispatch({ type: 'failed', error })
      } finally {
        busy = false
      }
    }, Math.max(1, settings.pollSeconds) * 1000)
    return () => clearInterval(timer)
  }, [live, state.loadedOnce, source, settings.pollSeconds])

  const retry = useCallback(() => {
    dispatch({ type: 'reloading' })
    setAttempt((n) => n + 1)
  }, [])

  const markNotificationsRead = useCallback(() => dispatch({ type: 'readNotifications' }), [])

  const value = useMemo(() => {
    let newestMs = null
    for (const item of [...state.flows, ...state.logs]) {
      if (item.tsMs == null || Number.isNaN(item.tsMs)) continue
      newestMs = newestMs == null ? item.tsMs : Math.max(newestMs, item.tsMs)
    }
    return { ...state, newestMs, mode: source.mode, polls: source.polls, live, setLive, retry, markNotificationsRead, source }
  }, [state, live, retry, markNotificationsRead, source])

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useNetGuardData() {
  return useContext(DataContext)
}
