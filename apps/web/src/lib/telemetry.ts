export interface ClientErrorPayload {
  message: string
  stack?: string
  route?: string
  step?: string
}

export function reportClientError(payload: ClientErrorPayload): void {
  try {
    const body = JSON.stringify({
      message: payload.message.slice(0, 1000),
      stack: payload.stack?.slice(0, 4000),
      route: (payload.route ?? (typeof window !== 'undefined' ? window.location.pathname : '')).slice(
        0,
        256,
      ),
      step: payload.step?.slice(0, 120),
    })
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' })
      if (navigator.sendBeacon('/api/client-errors', blob)) return
    }
    void fetch('/api/client-errors', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {})
  } catch {
    // Jangan pernah gagalkan UX karena telemetry.
  }
}
