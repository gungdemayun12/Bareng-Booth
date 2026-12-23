import { Hono } from 'hono'
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { InviteDetailResponse } from '@barengbooth/shared'
import { createDb, schema } from '../db/client'
import type { Env } from '../env'
import { AppError, ok } from '../lib/errors'
import { getAuthenticatedUser } from '../lib/auth'

export const invites = new Hono<{ Bindings: Env }>()

type InviteRow = typeof schema.roomInvites.$inferSelect
type RoomStatusValue = 'waiting' | 'active' | 'ended' | 'expired'

function toRoomStatus(value: string): RoomStatusValue {
  return value === 'active' || value === 'ended' || value === 'expired' ? value : 'waiting'
}

async function loadInvite(env: Env, token: string): Promise<InviteRow | null> {
  const db = createDb(env.DB)
  const rows = await db
    .select()
    .from(schema.roomInvites)
    .where(eq(schema.roomInvites.token, token))
    .limit(1)
  return rows[0] ?? null
}

/** GET /api/invites/:token : detail undangan room untuk halaman /undangan/:token. */
invites.get('/:token', async (c) => {
  const token = c.req.param('token')
  const invite = await loadInvite(c.env, token)
  if (!invite) throw new AppError('NOT_FOUND', 'Undangan tidak ditemukan atau sudah dihapus.')

  const db = createDb(c.env.DB)
  const now = Date.now()
  const roomRows = await db
    .select()
    .from(schema.rooms)
    .where(eq(schema.rooms.id, invite.roomId))
    .limit(1)
  const room = roomRows[0]
  const inviterRows = await db
    .select({ name: schema.users.name })
    .from(schema.users)
    .where(eq(schema.users.id, invite.inviterUserId))
    .limit(1)

  const expired = invite.expiresAt <= now
  const roomGone = !room || room.status === 'ended' || room.status === 'expired' || room.expiresAt <= now
  const valid = invite.status === 'pending' && !expired && !roomGone

  let seatsLeft = 0
  if (room && !roomGone) {
    const countRows = await db
      .select({ count: sql<number>`count(*)` })
      .from(schema.roomParticipants)
      .where(and(eq(schema.roomParticipants.roomId, room.id), isNull(schema.roomParticipants.leftAt)))
    seatsLeft = Math.max(0, room.maxParticipants - Number(countRows[0]?.count ?? 0))
  }

  const data: InviteDetailResponse = {
    token,
    status: expired && invite.status === 'pending' ? 'expired' : invite.status,
    valid,
    room:
      room && !roomGone
        ? {
            code: room.code,
            name: room.name,
            status: toRoomStatus(room.status),
            seatsLeft,
          }
        : null,
    inviterName: inviterRows[0]?.name ?? null,
  }
  return ok(c, data)
})

/** POST /api/invites/:token/accept : tandai undangan diterima (khusus penerima yang login). */
invites.post('/:token/accept', async (c) => {
  const user = await getAuthenticatedUser(c)
  if (!user) throw new AppError('AUTH_REQUIRED', 'Masuk dengan Google dulu untuk menerima undangan.')
  const token = c.req.param('token')
  const invite = await loadInvite(c.env, token)
  if (!invite) throw new AppError('NOT_FOUND', 'Undangan tidak ditemukan.')
  if (invite.inviteeUserId !== user.id) {
    throw new AppError('FORBIDDEN', 'Undangan ini bukan untuk akunmu.')
  }
  if (invite.status !== 'pending') throw new AppError('BAD_REQUEST', 'Undangan ini sudah diproses.')
  if (invite.expiresAt <= Date.now()) {
    throw new AppError('BAD_REQUEST', 'Undangan sudah kedaluwarsa.')
  }

  const db = createDb(c.env.DB)
  const roomRows = await db
    .select()
    .from(schema.rooms)
    .where(eq(schema.rooms.id, invite.roomId))
    .limit(1)
  const room = roomRows[0]
  if (!room || room.status === 'ended' || room.status === 'expired' || room.expiresAt <= Date.now()) {
    throw new AppError('ROOM_ENDED', 'Room undangan ini sudah berakhir.')
  }

  await db
    .update(schema.roomInvites)
    .set({ status: 'accepted' })
    .where(eq(schema.roomInvites.id, invite.id))
  return ok(c, { accepted: true, code: room.code })
})
