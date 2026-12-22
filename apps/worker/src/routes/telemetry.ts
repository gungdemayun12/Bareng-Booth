import { Hono } from 'hono'
import { z } from 'zod'
import type { Env } from '../env'
import { ok } from '../lib/errors'

const ClientErrorSchema = z.object({
  message: z.string().min(1).max(1000),
  stack: z.string().max(4000).optional(),
  route: z.string().max(256).optional(),
  step: z.string().max(120).optional(),
})

export const telemetry = new Hono<{ Bindings: Env }>()

telemetry.post('/', async (c) => {
  const raw = await c.req.json().catch(() => null)
  const parsed = ClientErrorSchema.safeParse(raw)
  if (!parsed.success) {
    return ok(c, { accepted: false })
  }
  console.error('CLIENT_ERROR', {
    ...parsed.data,
    ua: c.req.header('user-agent')?.slice(0, 180) ?? null,
    at: new Date().toISOString(),
  })
  return ok(c, { accepted: true })
})
