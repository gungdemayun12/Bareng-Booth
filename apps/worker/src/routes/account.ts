import { Hono } from 'hono'
import { eq } from 'drizzle-orm'
import { UpdateProfileInputSchema, type MeResponse } from '@barengbooth/shared'
import { createDb, schema } from '../db/client'
import type { Env } from '../env'
import { AppError, ok } from '../lib/errors'
import { clearUserSession, getAuthenticatedUser } from '../lib/auth'

export const account = new Hono<{ Bindings: Env }>()

/** GET /api/me : profil lengkap user yang sedang login (termasuk role). */
account.get('/', async (c) => {
  const user = await getAuthenticatedUser(c)
  const data: MeResponse = {
    user: user
      ? {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          friendCode: user.friendCode,
          role: user.role === 'admin' ? 'admin' : 'user',
          createdAt: user.createdAt,
        }
      : null,
  }
  return ok(c, data)
})

/** PATCH /api/me : ubah nama tampilan. */
account.patch('/', async (c) => {
  const user = await getAuthenticatedUser(c)
  if (!user) throw new AppError('AUTH_REQUIRED', 'Silakan masuk dengan Google terlebih dahulu.')
  const input = UpdateProfileInputSchema.parse(await c.req.json().catch(() => ({})))

  const db = createDb(c.env.DB)
  await db
    .update(schema.users)
    .set({ name: input.name, updatedAt: Date.now() })
    .where(eq(schema.users.id, user.id))
  return ok(c, { id: user.id, name: input.name })
})

/** DELETE /api/me : hapus akun beserta seluruh data terkait (cascade). */
account.delete('/', async (c) => {
  const user = await getAuthenticatedUser(c)
  if (!user) throw new AppError('AUTH_REQUIRED', 'Silakan masuk dengan Google terlebih dahulu.')

  const db = createDb(c.env.DB)
  await db.delete(schema.users).where(eq(schema.users.id, user.id))
  await clearUserSession(c)
  return ok(c, { deleted: true })
})
