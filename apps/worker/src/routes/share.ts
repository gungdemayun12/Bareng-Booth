import { Hono } from 'hono'
import { and, eq, gt, isNull } from 'drizzle-orm'
import type { ShareDetailResponse } from '@barengbooth/shared'
import { createDb, schema } from '../db/client'
import type { Env } from '../env'
import { AppError, ok } from '../lib/errors'
import { getPhoto } from '../lib/photo-storage'

export const share = new Hono<{ Bindings: Env }>()

const SLUG_PATTERN = /^[a-z0-9]{6,32}$/

async function findSharedGallery(env: Env, slug: string) {
  const db = createDb(env.DB)
  const now = Date.now()
  const rows = await db
    .select({
      id: schema.gallery.id,
      title: schema.gallery.title,
      mime: schema.gallery.mime,
      width: schema.gallery.width,
      height: schema.gallery.height,
      r2Key: schema.gallery.r2Key,
      createdAt: schema.gallery.createdAt,
      ownerName: schema.users.name,
    })
    .from(schema.gallery)
    .leftJoin(schema.users, eq(schema.gallery.userId, schema.users.id))
    .where(
      and(
        eq(schema.gallery.shareSlug, slug),
        eq(schema.gallery.visibility, 'unlisted'),
        isNull(schema.gallery.deletedAt),
        gt(schema.gallery.expiresAt, now),
      ),
    )
    .limit(1)
  return rows[0] ?? null
}

/** Metadata publik tautan berbagi; dipakai route dan injeksi meta OG di Worker. */
export async function getShareDetail(
  env: Env,
  rawSlug: string,
): Promise<ShareDetailResponse | null> {
  const slug = rawSlug.toLowerCase()
  if (!SLUG_PATTERN.test(slug)) return null
  const row = await findSharedGallery(env, slug)
  if (!row) return null
  return {
    slug,
    title: row.title,
    mime: row.mime,
    width: row.width,
    height: row.height,
    createdAt: row.createdAt,
    ownerName: row.ownerName ?? null,
    fileUrl: `/api/share/${slug}/file`,
    downloadUrl: `/api/share/${slug}/file?download=1`,
  }
}

/** GET /api/share/:slug : metadata publik untuk halaman berbagi /g/:slug. */
share.get('/:slug', async (c) => {
  const data = await getShareDetail(c.env, c.req.param('slug'))
  if (!data) throw new AppError('NOT_FOUND', 'Tautan berbagi tidak ditemukan atau sudah dicabut.')
  return ok(c, data)
})

/** GET /api/share/:slug/file : berkas gambar hasil berbagi (publik, hanya unlisted). */
share.get('/:slug/file', async (c) => {
  const slug = c.req.param('slug').toLowerCase()
  if (!SLUG_PATTERN.test(slug)) throw new AppError('NOT_FOUND', 'Tautan berbagi tidak ditemukan.')

  const row = await findSharedGallery(c.env, slug)
  if (!row) throw new AppError('NOT_FOUND', 'Tautan berbagi tidak ditemukan atau sudah dicabut.')

  const blob = await getPhoto(c.env, row.r2Key)
  if (!blob) throw new AppError('NOT_FOUND', 'File foto sudah tidak tersedia.')

  const download = c.req.query('download') === '1'
  const ext = row.mime === 'image/png' ? 'png' : row.mime === 'image/webp' ? 'webp' : 'jpg'
  const safeName = row.title.replace(/[^a-zA-Z0-9-_ ]/g, '').trim().replace(/\s+/g, '-') || 'barengbooth'
  return new Response(blob.body, {
    status: 200,
    headers: {
      'content-type': blob.contentType || row.mime || 'image/png',
      'content-length': String(blob.size),
      etag: blob.etag,
      'cache-control': 'public, max-age=3600',
      'content-disposition': `${download ? 'attachment' : 'inline'}; filename="${safeName}.${ext}"`,
    },
  })
})
