// Live data source: the NetGuard service. Only endpoints that exist are called.
import { request, ApiError } from './client'
import { maxSequence, splitRecords } from '../utils/normalize'

const PAGE = 1000

export function createLiveSource({ token }) {
  async function events(params) {
    const query = new URLSearchParams({ limit: String(PAGE) })
    for (const [key, value] of Object.entries(params)) if (value != null) query.set(key, String(value))
    const { ok, status, body } = await request(`/api/events?${query}`, { token })
    if (!ok || !Array.isArray(body?.events)) throw new ApiError('http', `GET /api/events answered HTTP ${status}.`, status)
    return body.events
  }

  async function summary() {
    const { ok, status, body } = await request('/api/summary', { token })
    if (!ok) throw new ApiError('http', `GET /api/summary answered HTTP ${status}.`, status)
    return body
  }

  return {
    mode: 'live',
    polls: true,
    async load() {
      const health = await request('/health', { token })
      const [summaryBody, records] = await Promise.all([summary(), events({})])
      return {
        health: { status: health.body?.status ?? 'unknown', reason: health.body?.reason ?? null, ok: health.ok },
        summary: summaryBody,
        ...splitRecords(records),
        maxSeq: maxSequence(records),
      }
    },
    // New records since the highest sequence number already loaded.
    async poll(afterSeq) {
      const [summaryBody, records] = await Promise.all([summary(), events({ after: afterSeq ?? 0 })])
      return { summary: summaryBody, ...splitRecords(records), maxSeq: maxSequence(records, afterSeq ?? 0) }
    },
  }
}
