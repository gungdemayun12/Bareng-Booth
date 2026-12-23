import { Hono } from 'hono'
import {
  AdminCatalogUpsertSchema,
  CatalogKindSchema,
  type AdminCatalogItem,
  type AdminCatalogListResponse,
  type AdminMeResponse,
  type CatalogKind,
} from '@barengbooth/shared'
import type { Env } from '../env'
import { AppError, ok } from '../lib/errors'
import { newId } from '../lib/ids'
import { getAuthenticatedUser } from '../lib/auth'

export const admin = new Hono<{ Bindings: Env }>()

function adminEmails(env: Env): string[] {
  return (
    env.ADMIN_EMAILS?.split(',')
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean) ?? []
  )
}

async function requireAdmin(c: { env: Env } & Parameters<typeof getAuthenticatedUser>[0]) {
  const user = await getAuthenticatedUser(c)
  if (!user) throw new AppError('AUTH_REQUIRED', 'Silakan masuk dengan Google terlebih dahulu.')
  const isAdmin = user.role === 'admin' || adminEmails(c.env).includes(user.email.toLowerCase())
  if (!isAdmin) throw new AppError('FORBIDDEN', 'Panel ini hanya untuk admin.')
  return user
}

type KindDef = {
  table: 'templates' | 'borders' | 'backgrounds' | 'stickers'
  detailColumn: 'description' | 'preview_key' | 'value' | 'r2_key'
}

const KIND_DEF: Record<CatalogKind, KindDef> = {
  templates: { table: 'templates', detailColumn: 'description' },
  borders: { table: 'borders', detailColumn: 'preview_key' },
  backgrounds: { table: 'backgrounds', detailColumn: 'value' },
  stickers: { table: 'stickers', detailColumn: 'r2_key' },
}

function rowToItem(kind: CatalogKind, row: Record<string, unknown>): AdminCatalogItem {
  const detailColumn = KIND_DEF[kind].detailColumn
  const detailValue = row[detailColumn]
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    category: String(row.category ?? ''),
    isActive: Number(row.is_active ?? 1) === 1,
    sortOrder: Number(row.sort_order ?? 0),
    detail: detailValue == null ? null : String(detailValue),
  }
}

async function listItems(env: Env, kind: CatalogKind): Promise<AdminCatalogItem[]> {
  const def = KIND_DEF[kind]
  const result = await env.DB.prepare(
    `SELECT * FROM ${def.table} ORDER BY sort_order ASC, name ASC LIMIT 500`,
  ).all<Record<string, unknown>>()
  return (result.results ?? []).map((row) => rowToItem(kind, row))
}

/** GET /api/admin/me : apakah akun ini admin. */
admin.get('/me', async (c) => {
  const user = await getAuthenticatedUser(c)
  const isAdmin = Boolean(
    user && (user.role === 'admin' || adminEmails(c.env).includes(user.email.toLowerCase())),
  )
  const data: AdminMeResponse = { isAdmin, email: user?.email ?? null }
  return ok(c, data)
})

/** GET /api/admin/catalog/:kind : daftar item katalog (termasuk yang nonaktif). */
admin.get('/catalog/:kind', async (c) => {
  await requireAdmin(c)
  const kind = CatalogKindSchema.parse(c.req.param('kind'))
  const data: AdminCatalogListResponse = { kind, items: await listItems(c.env, kind) }
  return ok(c, data)
})

/** POST /api/admin/catalog/:kind : tambah item katalog baru. */
admin.post('/catalog/:kind', async (c) => {
  await requireAdmin(c)
  const kind = CatalogKindSchema.parse(c.req.param('kind'))
  const input = AdminCatalogUpsertSchema.parse(await c.req.json().catch(() => ({})))
  const def = KIND_DEF[kind]
  const id = newId('cat')
  const now = Date.now()

  const columns = ['id', 'slug', 'name', 'category', 'is_active', 'sort_order']
  const values: unknown[] = [id, input.slug, input.name, input.category, input.isActive ? 1 : 0, input.sortOrder]
  if (input.detail !== undefined && input.detail !== null) {
    columns.push(def.detailColumn)
    values.push(input.detail)
  }

  if (kind === 'templates') {
    columns.push('supported_layouts', 'spec_key', 'preview_key', 'created_at', 'updated_at')
    values.push('[]', input.slug, input.detail ?? input.slug, now, now)
  } else if (kind === 'borders') {
    columns.push('style', 'config_json')
    values.push(input.category, '{}')
  } else if (kind === 'backgrounds') {
    columns.push('type', 'created_at')
    values.push('gradient', now)
  } else {
    columns.push('r2_key', 'width', 'height')
    values.push(input.detail ?? input.slug, 256, 256)
  }

  const placeholders = columns.map(() => '?').join(', ')
  await c.env.DB.prepare(
    `INSERT INTO ${def.table} (${columns.join(', ')}) VALUES (${placeholders})`,
  )
    .bind(...values)
    .run()
  return ok(c, { id }, 201)
})

/** PATCH /api/admin/catalog/:kind/:id : ubah item katalog. */
admin.patch('/catalog/:kind/:id', async (c) => {
  await requireAdmin(c)
  const kind = CatalogKindSchema.parse(c.req.param('kind'))
  const id = c.req.param('id')
  const input = AdminCatalogUpsertSchema.parse(await c.req.json().catch(() => ({})))
  const def = KIND_DEF[kind]

  const sets = ['slug = ?', 'name = ?', 'category = ?', 'is_active = ?', 'sort_order = ?']
  const values: unknown[] = [input.slug, input.name, input.category, input.isActive ? 1 : 0, input.sortOrder]
  if (input.detail !== undefined && input.detail !== null) {
    sets.push(`${def.detailColumn} = ?`)
    values.push(input.detail)
  }
  if (kind === 'templates') {
    sets.push('updated_at = ?')
    values.push(Date.now())
  }

  values.push(id)
  await c.env.DB.prepare(`UPDATE ${def.table} SET ${sets.join(', ')} WHERE id = ?`)
    .bind(...values)
    .run()
  return ok(c, { id })
})

/** DELETE /api/admin/catalog/:kind/:id : hapus item katalog. */
admin.delete('/catalog/:kind/:id', async (c) => {
  await requireAdmin(c)
  const kind = CatalogKindSchema.parse(c.req.param('kind'))
  const id = c.req.param('id')
  const def = KIND_DEF[kind]
  await c.env.DB.prepare(`DELETE FROM ${def.table} WHERE id = ?`).bind(id).run()
  return ok(c, { deleted: true })
})
