import { Hono } from 'hono'
import { and, desc, eq, inArray, or } from 'drizzle-orm'
import {
  LIMITS,
  SendFriendRequestInputSchema,
  type FriendEdgeDto,
  type FriendUserDto,
  type FriendsListResponse,
} from '@barengbooth/shared'
import { createDb, schema } from '../db/client'
import type { Env } from '../env'
import { AppError, ok } from '../lib/errors'
import { newId } from '../lib/ids'
import { getAuthenticatedUser } from '../lib/auth'

export const friends = new Hono<{ Bindings: Env }>()

const FRIENDS_MAX_EDGES = LIMITS.FRIENDS_MAX

type EdgeRow = typeof schema.friends.$inferSelect
type UserLite = { id: string; name: string; image: string | null; friendCode: string }

function toUserDto(user: UserLite): FriendUserDto {
  return { id: user.id, name: user.name, image: user.image, friendCode: user.friendCode }
}

function toEdgeDto(edge: EdgeRow, me: string, usersById: Map<string, UserLite>): FriendEdgeDto | null {
  const otherId = edge.requesterId === me ? edge.addresseeId : edge.requesterId
  const user = usersById.get(otherId)
  if (!user) return null
  return {
    id: edge.id,
    status: edge.status,
    createdAt: edge.createdAt,
    user: toUserDto(user),
  }
}

/** GET /api/friends : daftar teman, permintaan masuk, dan permintaan keluar. */
friends.get('/', async (c) => {
  const user = await getAuthenticatedUser(c)
  if (!user) throw new AppError('AUTH_REQUIRED', 'Silakan masuk dengan Google terlebih dahulu.')

  const db = createDb(c.env.DB)
  const edges = await db
    .select()
    .from(schema.friends)
    .where(or(eq(schema.friends.requesterId, user.id), eq(schema.friends.addresseeId, user.id)))
    .orderBy(desc(schema.friends.createdAt))

  const otherIds = [
    ...new Set(edges.map((edge) => (edge.requesterId === user.id ? edge.addresseeId : edge.requesterId))),
  ]
  const usersById = new Map<string, UserLite>()
  if (otherIds.length > 0) {
    const rows = await db
      .select({
        id: schema.users.id,
        name: schema.users.name,
        image: schema.users.image,
        friendCode: schema.users.friendCode,
      })
      .from(schema.users)
      .where(inArray(schema.users.id, otherIds))
    for (const row of rows) usersById.set(row.id, row)
  }

  const data: FriendsListResponse = { friends: [], incoming: [], outgoing: [] }
  for (const edge of edges) {
    const dto = toEdgeDto(edge, user.id, usersById)
    if (!dto) continue
    if (edge.status === 'accepted') data.friends.push(dto)
    else if (edge.status === 'pending' && edge.addresseeId === user.id) data.incoming.push(dto)
    else if (edge.status === 'pending' && edge.requesterId === user.id) data.outgoing.push(dto)
  }
  return ok(c, data)
})

/** POST /api/friends/request : kirim permintaan teman memakai kode teman 8 karakter. */
friends.post('/request', async (c) => {
  const user = await getAuthenticatedUser(c)
  if (!user) throw new AppError('AUTH_REQUIRED', 'Silakan masuk dengan Google terlebih dahulu.')

  const input = SendFriendRequestInputSchema.parse(await c.req.json().catch(() => ({})))
  if (input.code === user.friendCode) {
    throw new AppError('BAD_REQUEST', 'Itu kode temanmu sendiri. Minta kode dari temanmu, ya.')
  }

  const db = createDb(c.env.DB)
  const targetRows = await db
    .select({
      id: schema.users.id,
      name: schema.users.name,
      image: schema.users.image,
      friendCode: schema.users.friendCode,
    })
    .from(schema.users)
    .where(eq(schema.users.friendCode, input.code))
    .limit(1)
  const target = targetRows[0]
  if (!target) throw new AppError('NOT_FOUND', 'Kode teman tidak ditemukan. Cek lagi, ya.')
  if (target.id === user.id) throw new AppError('BAD_REQUEST', 'Tidak bisa menambahkan diri sendiri.')

  const existingRows = await db
    .select()
    .from(schema.friends)
    .where(
      or(
        and(eq(schema.friends.requesterId, user.id), eq(schema.friends.addresseeId, target.id)),
        and(eq(schema.friends.requesterId, target.id), eq(schema.friends.addresseeId, user.id)),
      ),
    )
    .limit(1)
  const existing = existingRows[0]
  const now = Date.now()

  if (existing) {
    if (existing.status === 'accepted') {
      throw new AppError('BAD_REQUEST', `${target.name} sudah jadi temanmu.`)
    }
    if (existing.status === 'blocked') {
      throw new AppError('FORBIDDEN', 'Permintaan teman ini tidak bisa diproses.')
    }
    // Lawan sudah mengirim permintaan lebih dulu: langsung terima.
    if (existing.status === 'pending' && existing.addresseeId === user.id) {
      await db
        .update(schema.friends)
        .set({ status: 'accepted', respondedAt: now })
        .where(eq(schema.friends.id, existing.id))
      return ok(c, { status: 'accepted', user: toUserDto(target) })
    }
    if (existing.status === 'pending') {
      throw new AppError('BAD_REQUEST', 'Permintaan sudah terkirim. Tunggu jawaban mereka.')
    }
    // declined sebelumnya: kirim ulang dari sisi kita.
    await db
      .update(schema.friends)
      .set({ status: 'pending', requesterId: user.id, addresseeId: target.id, createdAt: now, respondedAt: null })
      .where(eq(schema.friends.id, existing.id))
    return ok(c, { status: 'pending', user: toUserDto(target) })
  }

  const acceptedCount = await db
    .select({ id: schema.friends.id })
    .from(schema.friends)
    .where(
      and(
        eq(schema.friends.status, 'accepted'),
        or(eq(schema.friends.requesterId, user.id), eq(schema.friends.addresseeId, user.id)),
      ),
    )
  if (acceptedCount.length >= FRIENDS_MAX_EDGES) {
    throw new AppError('BAD_REQUEST', `Batas maksimal ${FRIENDS_MAX_EDGES} teman sudah tercapai.`)
  }

  await db.insert(schema.friends).values({
    id: newId('frd'),
    requesterId: user.id,
    addresseeId: target.id,
    status: 'pending',
    createdAt: now,
  })
  return ok(c, { status: 'pending', user: toUserDto(target) }, 201)
})

/** POST /api/friends/:id/accept : terima permintaan teman (hanya penerima). */
friends.post('/:id/accept', async (c) => {
  const user = await getAuthenticatedUser(c)
  if (!user) throw new AppError('AUTH_REQUIRED', 'Silakan masuk dengan Google terlebih dahulu.')
  const id = c.req.param('id')
  const db = createDb(c.env.DB)
  const rows = await db.select().from(schema.friends).where(eq(schema.friends.id, id)).limit(1)
  const edge = rows[0]
  if (!edge) throw new AppError('NOT_FOUND', 'Permintaan teman tidak ditemukan.')
  if (edge.addresseeId !== user.id) throw new AppError('FORBIDDEN', 'Bukan permintaan untukmu.')
  if (edge.status !== 'pending') throw new AppError('BAD_REQUEST', 'Permintaan ini sudah diproses.')

  await db
    .update(schema.friends)
    .set({ status: 'accepted', respondedAt: Date.now() })
    .where(eq(schema.friends.id, id))
  return ok(c, { status: 'accepted' })
})

/** POST /api/friends/:id/decline : tolak permintaan teman (hanya penerima). */
friends.post('/:id/decline', async (c) => {
  const user = await getAuthenticatedUser(c)
  if (!user) throw new AppError('AUTH_REQUIRED', 'Silakan masuk dengan Google terlebih dahulu.')
  const id = c.req.param('id')
  const db = createDb(c.env.DB)
  const rows = await db.select().from(schema.friends).where(eq(schema.friends.id, id)).limit(1)
  const edge = rows[0]
  if (!edge) throw new AppError('NOT_FOUND', 'Permintaan teman tidak ditemukan.')
  if (edge.addresseeId !== user.id) throw new AppError('FORBIDDEN', 'Bukan permintaan untukmu.')
  if (edge.status !== 'pending') throw new AppError('BAD_REQUEST', 'Permintaan ini sudah diproses.')

  await db
    .update(schema.friends)
    .set({ status: 'declined', respondedAt: Date.now() })
    .where(eq(schema.friends.id, id))
  return ok(c, { status: 'declined' })
})

/** DELETE /api/friends/:id : hapus pertemanan / batalkan permintaan. */
friends.delete('/:id', async (c) => {
  const user = await getAuthenticatedUser(c)
  if (!user) throw new AppError('AUTH_REQUIRED', 'Silakan masuk dengan Google terlebih dahulu.')
  const id = c.req.param('id')
  const db = createDb(c.env.DB)
  const rows = await db.select().from(schema.friends).where(eq(schema.friends.id, id)).limit(1)
  const edge = rows[0]
  if (!edge) throw new AppError('NOT_FOUND', 'Data teman tidak ditemukan.')
  if (edge.requesterId !== user.id && edge.addresseeId !== user.id) {
    throw new AppError('FORBIDDEN', 'Kamu tidak terkait dengan data ini.')
  }
  await db.delete(schema.friends).where(eq(schema.friends.id, id))
  return ok(c, { deleted: true })
})
