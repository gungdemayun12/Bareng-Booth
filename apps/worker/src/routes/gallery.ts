import { Hono } from 'hono'
import { and, desc, eq, gt, isNull } from 'drizzle-orm'
import { LIMITS, MS_PER_DAY } from '@barengbooth/shared'
import type { Env } from '../env'
import { createDb, schema } from '../db/client'
import { AppError, ok } from '../lib/errors'
import { newId } from '../lib/ids'
import { getAuthenticatedUser } from '../lib/auth'
import { deletePhoto, getPhoto, putPhoto } from '../lib/photo-storage'

export const gallery = new Hono<{ Bindings: Env }>()

function generateShareSlug(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789'
  const bytes = new Uint8Array(10)
  crypto.getRandomValues(bytes)
  let out = ''
  for (const b of bytes) out += alphabet[b % alphabet.length]
  return out
}

/** GET /api/gallery : daftar foto galeri milik user dan riwayat room terakhir. */
gallery.get('/', async (c) => {
  const user = await getAuthenticatedUser(c)
  if (!user) throw new AppError('AUTH_REQUIRED', 'Silakan masuk dengan Google terlebih dahulu.')

  const db = createDb(c.env.DB)
  const now = Date.now()

  const items = await db
    .select()
    .from(schema.gallery)
    .where(
      and(
        eq(schema.gallery.userId, user.id),
        isNull(schema.gallery.deletedAt),
        gt(schema.gallery.expiresAt, now),
      ),
    )
    .orderBy(desc(schema.gallery.createdAt))
    .limit(LIMITS.GALLERY_MAX_ITEMS_PER_USER)

  const recentRooms = await db
    .select({
      roomId: schema.rooms.id,
      code: schema.rooms.code,
      name: schema.rooms.name,
      status: schema.rooms.status,
      createdAt: schema.rooms.createdAt,
      role: schema.roomParticipants.role,
    })
    .from(schema.roomParticipants)
    .innerJoin(schema.rooms, eq(schema.roomParticipants.roomId, schema.rooms.id))
    .where(eq(schema.roomParticipants.userId, user.id))
    .orderBy(desc(schema.rooms.createdAt))
    .limit(12)

  return ok(c, {
    items: items.map((item) => ({
      id: item.id,
      title: item.title,
      outputType: item.outputType,
      layoutId: item.layoutId,
      templateId: item.templateId,
      borderId: item.borderId,
      mime: item.mime,
      width: item.width,
      height: item.height,
      sizeBytes: item.sizeBytes,
      visibility: item.visibility,
      shareSlug: item.shareSlug,
      createdAt: item.createdAt,
      expiresAt: item.expiresAt,
      fileUrl: `/api/gallery/${item.id}/file`,
    })),
    rooms: recentRooms,
  })
})

/** POST /api/gallery : unggah hasil foto/strip ke galeri akun (D1 photo_blobs). */
gallery.post('/', async (c) => {
  const user = await getAuthenticatedUser(c)
  if (!user) throw new AppError('AUTH_REQUIRED', 'Silakan masuk dengan Google terlebih dahulu.')

  const form = await c.req.formData()
  const file = form.get('file')
  if (!file || typeof file === 'string' || typeof (file as Blob).arrayBuffer !== 'function') {
    throw new AppError('VALIDATION_ERROR', 'File foto wajib disertakan.')
  }
  const uploadFile = file as Blob
  const mime = uploadFile.type || 'image/jpeg'
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(mime)) {
    throw new AppError('VALIDATION_ERROR', 'Format file harus PNG, JPG, atau WebP.')
  }
  if (uploadFile.size === 0 || uploadFile.size > LIMITS.GALLERY_UPLOAD_MAX_BYTES) {
    throw new AppError('VALIDATION_ERROR', 'Ukuran file maksimal 15 MB.')
  }

  const titleRaw = form.get('title')
  const title =
    typeof titleRaw === 'string' && titleRaw.trim().length > 0
      ? titleRaw.trim().slice(0, 80)
      : 'Hasil BarengBooth'
  const layoutId = typeof form.get('layoutId') === 'string' ? String(form.get('layoutId')) : null
  const templateId =
    typeof form.get('templateId') === 'string' && String(form.get('templateId')).length > 0
      ? String(form.get('templateId'))
      : null
  const borderId =
    typeof form.get('borderId') === 'string' && String(form.get('borderId')).length > 0
      ? String(form.get('borderId'))
      : null
  const widthNum = Number(form.get('width') ?? 0)
  const heightNum = Number(form.get('height') ?? 0)
  const outputRaw = String(form.get('outputType') ?? 'framed')
  const outputType =
    outputRaw === 'raw' || outputRaw === 'plain' || outputRaw === 'zip' ? outputRaw : 'framed'

  const id = newId('gal')
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg'
  const r2Key = `gallery/${user.id}/${id}.${ext}`
  const buffer = await uploadFile.arrayBuffer()
  await putPhoto(c.env, r2Key, buffer, mime)

  const now = Date.now()
  const expiresAt = now + LIMITS.USER_GALLERY_RETENTION_DAYS * MS_PER_DAY
  const db = createDb(c.env.DB)
  await db.insert(schema.gallery).values({
    id,
    userId: user.id,
    title,
    outputType,
    layoutId,
    templateId,
    borderId,
    r2Key,
    mime,
    width: Number.isFinite(widthNum) && widthNum > 0 ? Math.round(widthNum) : null,
    height: Number.isFinite(heightNum) && heightNum > 0 ? Math.round(heightNum) : null,
    sizeBytes: buffer.byteLength,
    visibility: 'private',
    createdAt: now,
    expiresAt,
  })

  return ok(
    c,
    {
      id,
      title,
      fileUrl: `/api/gallery/${id}/file`,
      createdAt: now,
      expiresAt,
    },
    201,
  )
})

/** GET /api/gallery/:id/file : ambil file gambar galeri (pemilik atau unlisted). */
gallery.get('/:id/file', async (c) => {
  const id = c.req.param('id')
  const db = createDb(c.env.DB)
  const rows = await db
    .select()
    .from(schema.gallery)
    .where(and(eq(schema.gallery.id, id), isNull(schema.gallery.deletedAt)))
    .limit(1)
  const row = rows[0]
  if (!row) throw new AppError('NOT_FOUND', 'Foto galeri tidak ditemukan.')

  if (row.visibility !== 'unlisted') {
    const user = await getAuthenticatedUser(c)
    if (!user || user.id !== row.userId) {
      throw new AppError('FORBIDDEN', 'Kamu tidak punya akses ke foto ini.')
    }
  }

  const blob = await getPhoto(c.env, row.r2Key)
  if (!blob) throw new AppError('NOT_FOUND', 'File foto sudah tidak tersedia.')

  return new Response(blob.body, {
    status: 200,
    headers: {
      'content-type': blob.contentType || row.mime || 'image/png',
      'content-length': String(blob.size),
      etag: blob.etag,
      'cache-control': 'private, max-age=3600',
      'content-disposition': 'inline',
    },
  })
})

/** PATCH /api/gallery/:id : ubah visibilitas (private/unlisted) atau judul. */
gallery.patch('/:id', async (c) => {
  const user = await getAuthenticatedUser(c)
  if (!user) throw new AppError('AUTH_REQUIRED', 'Silakan masuk dengan Google terlebih dahulu.')
  const id = c.req.param('id')
  const body = (await c.req.json().catch(() => ({}))) as {
    visibility?: 'private' | 'unlisted'
    title?: string
  }

  const db = createDb(c.env.DB)
  const rows = await db
    .select()
    .from(schema.gallery)
    .where(and(eq(schema.gallery.id, id), eq(schema.gallery.userId, user.id), isNull(schema.gallery.deletedAt)))
    .limit(1)
  const row = rows[0]
  if (!row) throw new AppError('NOT_FOUND', 'Foto galeri tidak ditemukan.')

  const nextVisibility =
    body.visibility === 'unlisted' || body.visibility === 'private'
      ? body.visibility
      : row.visibility
  const nextSlug =
    nextVisibility === 'unlisted' ? (row.shareSlug ?? generateShareSlug()) : null
  const nextTitle =
    typeof body.title === 'string' && body.title.trim().length > 0
      ? body.title.trim().slice(0, 80)
      : row.title

  await db
    .update(schema.gallery)
    .set({
      visibility: nextVisibility,
      shareSlug: nextSlug,
      title: nextTitle,
    })
    .where(eq(schema.gallery.id, id))

  return ok(c, {
    id,
    visibility: nextVisibility,
    shareSlug: nextSlug,
    title: nextTitle,
  })
})

/** DELETE /api/gallery/:id : hapus foto dari galeri dan bersihkan blob D1. */
gallery.delete('/:id', async (c) => {
  const user = await getAuthenticatedUser(c)
  if (!user) throw new AppError('AUTH_REQUIRED', 'Silakan masuk dengan Google terlebih dahulu.')
  const id = c.req.param('id')
  const db = createDb(c.env.DB)
  const rows = await db
    .select()
    .from(schema.gallery)
    .where(and(eq(schema.gallery.id, id), eq(schema.gallery.userId, user.id), isNull(schema.gallery.deletedAt)))
    .limit(1)
  const row = rows[0]
  if (!row) throw new AppError('NOT_FOUND', 'Foto galeri tidak ditemukan.')

  await db
    .update(schema.gallery)
    .set({ deletedAt: Date.now() })
    .where(eq(schema.gallery.id, id))
  await deletePhoto(c.env, row.r2Key)

  return ok(c, { deleted: true })
})
