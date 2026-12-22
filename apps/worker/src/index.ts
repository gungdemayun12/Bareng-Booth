import { Hono } from 'hono'
import { ZodError } from 'zod'
import type { ApiFailure } from '@barengbooth/shared'
import type { Env } from './env'
import { RoomDO } from './durable/room'
import { AppError } from './lib/errors'
import { deletePhoto } from './lib/photo-storage'
import { api } from './routes'

export { RoomDO }

const app = new Hono<{ Bindings: Env }>()

app.use('/api/*', async (c, next) => {
  await next()
  c.header('X-Content-Type-Options', 'nosniff')
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin')
  c.header('X-Frame-Options', 'DENY')
  if (!c.res.headers.has('cache-control')) c.header('Cache-Control', 'no-store')
})

app.route('/api', api)

app.notFound((c) => {
  const body: ApiFailure = {
    success: false,
    error: { code: 'NOT_FOUND', message: 'Endpoint API tidak ditemukan.' },
  }
  return c.json(body, 404)
})

app.onError((error, c) => {
  if (error instanceof AppError) {
    const body: ApiFailure = {
      success: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.details === undefined ? {} : { details: error.details }),
      },
    }
    return c.json(body, error.status)
  }
  if (error instanceof ZodError) {
    const body: ApiFailure = {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Data yang dikirim tidak valid.',
        details: error.issues,
      },
    }
    return c.json(body, 422)
  }
  console.error('Unhandled API error', error)
  const body: ApiFailure = {
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan pada server.' },
  }
  return c.json(body, 500)
})

export default {
  fetch: app.fetch,
  async scheduled(_controller, env, ctx): Promise<void> {
    ctx.waitUntil(
      (async () => {
        const now = Date.now()
        let deletedPhotos = 0
        let failedObjects = 0
        try {
          const expired = await env.DB.prepare(
            'SELECT id, r2_key FROM session_photos WHERE expires_at IS NOT NULL AND expires_at <= ? ORDER BY expires_at ASC LIMIT 200',
          )
            .bind(now)
            .all<{ id: string; r2_key: string }>()
          const rows = expired.results ?? []
          const removedIds: string[] = []
          for (const row of rows) {
            try {
              await deletePhoto(env, row.r2_key)
              removedIds.push(row.id)
            } catch (error) {
              failedObjects += 1
              console.error('Gagal menghapus objek R2 kedaluwarsa', row.r2_key, error)
            }
          }
          if (removedIds.length > 0) {
            await env.DB.batch(
              removedIds.map((id) =>
                env.DB.prepare('DELETE FROM session_photos WHERE id = ?').bind(id),
              ),
            )
            deletedPhotos = removedIds.length
          }

          // Bersihkan item galeri yang sudah kedaluwarsa atau dihapus.
          const expiredGallery = await env.DB.prepare(
            'SELECT id, r2_key FROM gallery WHERE expires_at <= ? OR deleted_at IS NOT NULL LIMIT 200',
          )
            .bind(now)
            .all<{ id: string; r2_key: string }>()
          const galRows = expiredGallery.results ?? []
          const removedGalIds: string[] = []
          for (const row of galRows) {
            try {
              await deletePhoto(env, row.r2_key)
              removedGalIds.push(row.id)
            } catch {
              failedObjects += 1
            }
          }
          if (removedGalIds.length > 0) {
            await env.DB.batch(
              removedGalIds.map((id) => env.DB.prepare('DELETE FROM gallery WHERE id = ?').bind(id)),
            )
            deletedPhotos += removedGalIds.length
          }
        } catch (error) {
          console.error('Cron cleanup foto kedaluwarsa gagal', error)
        }
        console.log(
          JSON.stringify({
            event: 'cron.cleanup',
            env: env.APP_ENV ?? 'development',
            at: new Date().toISOString(),
            deletedPhotos,
            failedObjects,
          }),
        )
      })(),
    )
  },
} satisfies ExportedHandler<Env>
