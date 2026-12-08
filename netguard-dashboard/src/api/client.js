// One fetch wrapper for every backend call, so errors look the same everywhere.

export class ApiError extends Error {
  constructor(kind, message, status = null) {
    super(message)
    this.kind = kind // 'unreachable' | 'unauthorized' | 'http' | 'invalid'
    this.status = status
  }
}

export async function request(path, { token, timeoutMs = 8000 } = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  let response
  try {
    response = await fetch(path, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      signal: controller.signal,
    })
  } catch {
    throw new ApiError('unreachable', 'The NetGuard service did not answer.')
  } finally {
    clearTimeout(timer)
  }
  if (response.status === 401) throw new ApiError('unauthorized', 'The service needs a valid bearer token.', 401)
  let body
  try {
    body = await response.json()
  } catch {
    // The dev proxy answers with HTML or plain text when the service is down.
    if (response.status >= 500) throw new ApiError('unreachable', `The NetGuard service did not answer (HTTP ${response.status} from the dev-server proxy on ${path}).`, response.status)
    throw new ApiError('invalid', `Unexpected answer from ${path} (HTTP ${response.status}, not JSON).`, response.status)
  }
  return { status: response.status, ok: response.ok, body }
}
