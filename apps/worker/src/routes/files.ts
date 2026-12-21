import { Hono } from 'hono'
import type { Env } from '../env'
import { AppError } from '../lib/errors'
import { authenticateParticipant } from '../lib/participant-auth'
import { getPhoto } from '../lib/photo-storage'

export const files = new Hono<{ Bindings: Env }>()

type PhotoFileRow = {
  id: string
  r2_key: string
  mime: string
  room_id: string
}

/** GET /api/files/photos/:photoId : stream foto sesi dari R2 privat (wajib token peserta room). */
files.get('/photos/:photoId', async (c) => {
  const identity = await authenticateParticipant(c, c.env)
  const photoId = c.req.param('photoId')
  const row = await c.env.DB.prepare(
    `SELECT sp.id, sp.r2_key, sp.mime, ps.room_id
     FROM session_photos sp
     JOIN photo_sessions ps ON ps.id = sp.session_id
     WHERE sp.id = ? LIMIT 1`,
  )
    .bind(photoId)
    .first<PhotoFileRow>()
  if (!row) throw new AppError('NOT_FOUND', 'Foto tidak ditemukan.')
  if (row.room_id !== identity.roomId) {
    throw new AppError('FORBIDDEN', 'Kamu tidak punya akses ke foto ini.')
  }

  const photo = await getPhoto(c.env, row.r2_key)
  if (!photo) throw new AppError('NOT_FOUND', 'File foto sudah tidak tersedia.')

  return new Response(photo.body, {
    status: 200,
    headers: {
      'content-type': photo.contentType || row.mime || 'image/jpeg',
      'content-length': String(photo.size),
      etag: photo.etag,
      'cache-control': 'private, max-age=3600',
      'content-disposition': 'inline',
    },
  })
})
