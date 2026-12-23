import { Hono } from 'hono'
import type { HealthResponse } from '@barengbooth/shared'
import type { Env } from '../env'
import { WORKER_VERSION } from '../env'
import { ok } from '../lib/errors'
import { account } from './account'
import { admin } from './admin'
import { auth } from './auth'
import { catalog } from './catalog'
import { files } from './files'
import { friends } from './friends'
import { gallery } from './gallery'
import { invites } from './invites'
import { rooms } from './rooms'
import { sessions } from './sessions'
import { share } from './share'
import { telemetry } from './telemetry'

export const api = new Hono<{ Bindings: Env }>()

api.get('/', (c) =>
  ok(c, {
    name: 'BarengBooth API',
    version: WORKER_VERSION,
    docs: 'Lihat PRD-Photobooth-Online.md §10',
  }),
)

api.get('/health', async (c) => {
  let d1: 'ok' | 'error' = 'ok'
  try {
    await c.env.DB.prepare('SELECT 1 AS ok').first()
  } catch {
    d1 = 'error'
  }

  const probe = async (bucket: R2Bucket | undefined): Promise<boolean> => {
    if (!bucket) return false
    try {
      await bucket.head('__healthcheck__')
      return true
    } catch {
      return false
    }
  }
  const [r2Public, r2Private] = await Promise.all([
    probe(c.env.BUCKET_PUBLIC),
    probe(c.env.BUCKET_PRIVATE),
  ])

  const data: HealthResponse = {
    status: d1 === 'ok' ? 'ok' : 'error',
    name: 'BarengBooth API',
    version: WORKER_VERSION,
    env: c.env.APP_ENV ?? 'development',
    time: Date.now(),
    services: { d1, r2Public, r2Private },
  }
  return ok(c, data, d1 === 'ok' ? 200 : 503)
})

api.route('/me', account)
api.route('/admin', admin)
api.route('/auth', auth)
api.route('/catalog', catalog)
api.route('/files', files)
api.route('/friends', friends)
api.route('/gallery', gallery)
api.route('/invites', invites)
api.route('/rooms', rooms)
api.route('/sessions', sessions)
api.route('/share', share)
api.route('/client-errors', telemetry)
