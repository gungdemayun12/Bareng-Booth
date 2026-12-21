import { Hono } from 'hono'
import { eq } from 'drizzle-orm'
import { LAYOUTS } from '@barengbooth/shared'
import { createDb, schema } from '../db/client'
import type { Env } from '../env'
import { ok } from '../lib/errors'

export const catalog = new Hono<{ Bindings: Env }>()

const publicUrl = (base: string | undefined, key: string | null): string | null => {
  if (!key) return null
  if (/^https?:\/\//.test(key)) return key
  if (!base) return key
  return `${base.replace(/\/+$/, '')}/${key.replace(/^\/+/, '')}`
}

catalog.get('/layouts', (c) => ok(c, { items: LAYOUTS }))

catalog.get('/templates', async (c) => {
  const db = createDb(c.env.DB)
  const rows = await db.select().from(schema.templates).where(eq(schema.templates.isActive, true))
  return ok(c, {
    items: rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      category: row.category,
      supportedLayouts: JSON.parse(row.supportedLayouts) as string[],
      specUrl: publicUrl(c.env.CDN_URL, row.specKey),
      previewUrl: publicUrl(c.env.CDN_URL, row.previewKey),
      sortOrder: row.sortOrder,
    })),
  })
})

catalog.get('/borders', async (c) => {
  const db = createDb(c.env.DB)
  const rows = await db.select().from(schema.borders).where(eq(schema.borders.isActive, true))
  return ok(c, {
    items: rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      category: row.category,
      style: row.style,
      config: JSON.parse(row.configJson) as unknown,
      previewUrl: publicUrl(c.env.CDN_URL, row.previewKey),
      sortOrder: row.sortOrder,
    })),
  })
})

catalog.get('/backgrounds', async (c) => {
  const db = createDb(c.env.DB)
  const rows = await db
    .select()
    .from(schema.backgrounds)
    .where(eq(schema.backgrounds.isActive, true))
  return ok(c, {
    items: rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      category: row.category,
      type: row.type,
      value: row.value,
      imageUrl: publicUrl(c.env.CDN_URL, row.r2Key),
      previewUrl: publicUrl(c.env.CDN_URL, row.previewKey),
      sortOrder: row.sortOrder,
    })),
  })
})

catalog.get('/stickers', async (c) => {
  const db = createDb(c.env.DB)
  const rows = await db.select().from(schema.stickers).where(eq(schema.stickers.isActive, true))
  return ok(c, {
    items: rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      category: row.category,
      imageUrl: publicUrl(c.env.CDN_URL, row.r2Key),
      width: row.width,
      height: row.height,
      sortOrder: row.sortOrder,
    })),
  })
})
