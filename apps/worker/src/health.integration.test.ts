import { SELF } from 'cloudflare:test'
import { describe, expect, it } from 'vitest'
import type { ApiFailure, ApiSuccess, HealthResponse } from '@barengbooth/shared'

describe('GET /api/health di runtime Workers', () => {
  it('melaporkan D1 siap tanpa R2 (penyimpanan foto cadangan D1)', async () => {
    const response = await SELF.fetch('https://example.com/api/health')
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')

    const body = (await response.json()) as ApiSuccess<HealthResponse>
    expect(body.success).toBe(true)
    expect(body.data.status).toBe('ok')
    expect(body.data.services).toEqual({ d1: 'ok', r2Public: false, r2Private: false })
  })

  it('endpoint API tak dikenal mengembalikan 404 JSON dengan envelope error', async () => {
    const response = await SELF.fetch('https://example.com/api/tidak-ada')
    expect(response.status).toBe(404)

    const body = (await response.json()) as ApiFailure
    expect(body.success).toBe(false)
    expect(body.error.code).toBe('NOT_FOUND')
  })
})
