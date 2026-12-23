import { Hono } from 'hono'
import { and, eq, isNull, or, sql } from 'drizzle-orm'
import {
  CreateInviteInputSchema,
  CreateRoomInputSchema,
  JoinRoomInputSchema,
  LIMITS,
  RoomCodeSchema,
  type CreateInviteResponse,
  type RoomEnterResponse,
  type RoomPreviewResponse,
  type RoomStatus,
} from '@barengbooth/shared'
import { createDb, schema } from '../db/client'
import type { Env } from '../env'
import { AppError, ok } from '../lib/errors'
import { generateRoomCode, newId } from '../lib/ids'
import { getAuthenticatedUser } from '../lib/auth'
import {
  resolveParticipantSecret,
  signParticipantToken,
  verifyParticipantToken,
} from '../lib/tokens'

export const rooms = new Hono<{ Bindings: Env }>()

type IpWindow = { windowStart: number; count: number }
const createIpWindows = new Map<string, IpWindow>()
const joinIpWindows = new Map<string, IpWindow>()
const shutterLastAt = new Map<string, number>()

function checkIpRateLimit(
  store: Map<string, IpWindow>,
  ip: string,
  limit: number,
  windowMs: number,
  message: string,
): void {
  const now = Date.now()
  if (store.size > 1000) {
    for (const [key, entry] of store) {
      if (now - entry.windowStart >= windowMs) store.delete(key)
    }
  }
  const current = store.get(ip)
  if (!current || now - current.windowStart >= windowMs) {
    store.set(ip, { windowStart: now, count: 1 })
    return
  }
  current.count += 1
  if (current.count > limit) {
    throw new AppError('RATE_LIMITED', message)
  }
}

function clientIp(c: { req: { header: (name: string) => string | undefined } }): string {
  return (
    c.req.header('cf-connecting-ip') ||
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  )
}

async function readJson(c: { req: { json: () => Promise<unknown> } }): Promise<unknown> {
  try {
    return await c.req.json()
  } catch {
    throw new AppError('BAD_REQUEST', 'Body request harus berupa JSON yang valid.')
  }
}

function shareUrl(baseUrl: string, code: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/ruang/${code}`
}

function toRoomStatus(value: string): RoomStatus {
  return value === 'active' || value === 'ended' || value === 'expired' ? value : 'waiting'
}

/** POST /api/rooms : buat room baru (tamu atau user login). */
rooms.post('/', async (c) => {
  checkIpRateLimit(
    createIpWindows,
    clientIp(c),
    15,
    60 * 60 * 1000,
    'Terlalu banyak membuat room dalam waktu singkat. Coba lagi nanti.',
  )
  const input = CreateRoomInputSchema.parse(await readJson(c))
  const db = createDb(c.env.DB)
  const now = Date.now()

  const roomId = newId('rom')
  const participantId = newId('par')
  const guestId = newId('gst')
  const participantKey = `guest:${guestId}`

  let code = generateRoomCode()
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const existing = await db
      .select({ id: schema.rooms.id })
      .from(schema.rooms)
      .where(eq(schema.rooms.code, code))
      .limit(1)
    if (existing.length === 0) break
    code = generateRoomCode()
  }

  const expiresAt = now + LIMITS.ROOM_TTL_MS
  await db.batch([
    db.insert(schema.rooms).values({
      id: roomId,
      code,
      name: input.roomName ?? null,
      hostGuestId: guestId,
      maxParticipants: LIMITS.ROOM_MAX_PARTICIPANTS,
      status: 'waiting',
      createdAt: now,
      expiresAt,
      lastActivityAt: now,
    }),
    db.insert(schema.roomParticipants).values({
      id: participantId,
      roomId,
      guestId,
      participantKey,
      displayName: input.displayName,
      role: 'host',
      joinedAt: now,
      lastSeenAt: now,
    }),
  ])

  const secret = resolveParticipantSecret(c.env.PARTICIPANT_TOKEN_SECRET, c.env.APP_ENV)
  const participantToken = await signParticipantToken(
    {
      sub: participantId,
      roomId,
      roomCode: code,
      key: participantKey,
      role: 'host',
      displayName: input.displayName,
      kind: 'guest',
    },
    secret,
  )

  const stub = c.env.ROOMS.get(c.env.ROOMS.idFromName(code))
  await stub.fetch(
    new Request('https://room.internal/internal/init', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        roomId,
        code,
        name: input.roomName ?? null,
        hostKey: participantKey,
        maxParticipants: LIMITS.ROOM_MAX_PARTICIPANTS,
      }),
    }),
  )

  const baseUrl = c.env.APP_URL || new URL(c.req.url).origin
  const data: RoomEnterResponse = {
    room: {
      id: roomId,
      code,
      name: input.roomName ?? null,
      status: 'waiting',
      maxParticipants: LIMITS.ROOM_MAX_PARTICIPANTS,
      expiresAt,
    },
    self: {
      participantId,
      participantKey,
      role: 'host',
      displayName: input.displayName,
    },
    participantToken,
    shareUrl: shareUrl(baseUrl, code),
  }
  return ok(c, data, 201)
})

/** GET /api/rooms/:code/turn : kredensial ICE/TURN untuk WebRTC (Cloudflare Calls bila tersedia). */
type IceServerEntry = { urls: string | string[]; username?: string; credential?: string }

rooms.get('/:code/turn', async (c) => {
  RoomCodeSchema.parse(c.req.param('code'))
  const fallback: IceServerEntry[] = [
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:stun.l.google.com:19302' },
  ]
  const keyId = c.env.TURN_KEY_ID
  const apiToken = c.env.TURN_KEY_API_TOKEN
  if (!keyId || !apiToken) {
    return ok(c, { iceServers: fallback })
  }
  try {
    const ttl = Number(c.env.TURN_CREDENTIAL_TTL ?? '3600') || 3600
    const res = await fetch(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${apiToken}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ ttl }),
      },
    )
    if (!res.ok) return ok(c, { iceServers: fallback })
    const json = (await res.json()) as { iceServers?: IceServerEntry[] }
    return ok(c, { iceServers: json.iceServers && json.iceServers.length > 0 ? json.iceServers : fallback })
  } catch {
    return ok(c, { iceServers: fallback })
  }
})

/** GET /api/rooms/:code : pratinjau room sebelum join. */
rooms.get('/:code', async (c) => {
  const code = RoomCodeSchema.parse(c.req.param('code'))
  const db = createDb(c.env.DB)
  const rows = await db.select().from(schema.rooms).where(eq(schema.rooms.code, code)).limit(1)
  const room = rows[0]
  if (!room) throw new AppError('ROOM_NOT_FOUND', 'Room tidak ditemukan. Cek lagi kodenya, ya.')

  const now = Date.now()
  if (room.status === 'ended' || room.status === 'expired' || room.expiresAt <= now) {
    throw new AppError('ROOM_ENDED', 'Room ini sudah berakhir.')
  }

  const countRows = await db
    .select({ count: sql<number>`count(*)` })
    .from(schema.roomParticipants)
    .where(and(eq(schema.roomParticipants.roomId, room.id), isNull(schema.roomParticipants.leftAt)))
  const joinedCount = Number(countRows[0]?.count ?? 0)

  const data: RoomPreviewResponse = {
    code: room.code,
    name: room.name,
    status: toRoomStatus(room.status),
    maxParticipants: room.maxParticipants,
    joinedCount,
    seatsLeft: Math.max(0, room.maxParticipants - joinedCount),
  }
  return ok(c, data)
})

/** POST /api/rooms/:code/join : gabung room sebagai tamu. */
rooms.post('/:code/join', async (c) => {
  checkIpRateLimit(
    joinIpWindows,
    clientIp(c),
    40,
    15 * 60 * 1000,
    'Terlalu banyak percobaan gabung room. Tunggu sebentar lalu coba lagi.',
  )
  const code = RoomCodeSchema.parse(c.req.param('code'))
  const input = JoinRoomInputSchema.parse(await readJson(c))
  const db = createDb(c.env.DB)
  const now = Date.now()

  const roomRows = await db.select().from(schema.rooms).where(eq(schema.rooms.code, code)).limit(1)
  const room = roomRows[0]
  if (!room) throw new AppError('ROOM_NOT_FOUND', 'Room tidak ditemukan. Cek lagi kodenya, ya.')
  if (room.status === 'ended' || room.status === 'expired' || room.expiresAt <= now) {
    throw new AppError('ROOM_ENDED', 'Room ini sudah berakhir.')
  }

  const countRows = await db
    .select({ count: sql<number>`count(*)` })
    .from(schema.roomParticipants)
    .where(and(eq(schema.roomParticipants.roomId, room.id), isNull(schema.roomParticipants.leftAt)))
  const joinedCount = Number(countRows[0]?.count ?? 0)
  if (joinedCount >= room.maxParticipants) {
    throw new AppError(
      'ROOM_FULL',
      `Room ini sudah penuh (${joinedCount}/${room.maxParticipants}). Minta host membuat room baru, ya.`,
    )
  }

  const participantId = newId('par')
  const guestId = newId('gst')
  const participantKey = `guest:${guestId}`

  await db.insert(schema.roomParticipants).values({
    id: participantId,
    roomId: room.id,
    guestId,
    participantKey,
    displayName: input.displayName,
    role: 'member',
    joinedAt: now,
    lastSeenAt: now,
  })
  await db.update(schema.rooms).set({ lastActivityAt: now }).where(eq(schema.rooms.id, room.id))

  const secret = resolveParticipantSecret(c.env.PARTICIPANT_TOKEN_SECRET, c.env.APP_ENV)
  const participantToken = await signParticipantToken(
    {
      sub: participantId,
      roomId: room.id,
      roomCode: room.code,
      key: participantKey,
      role: 'member',
      displayName: input.displayName,
      kind: 'guest',
    },
    secret,
  )

  const baseUrl = c.env.APP_URL || new URL(c.req.url).origin
  const data: RoomEnterResponse = {
    room: {
      id: room.id,
      code: room.code,
      name: room.name,
      status: toRoomStatus(room.status),
      maxParticipants: room.maxParticipants,
      expiresAt: room.expiresAt,
    },
    self: {
      participantId,
      participantKey,
      role: 'member',
      displayName: input.displayName,
    },
    participantToken,
    shareUrl: shareUrl(baseUrl, room.code),
  }
  return ok(c, data, 201)
})

/**
 * POST /api/rooms/:code/invite : kirim undangan room ke teman (yang sudah berteman).
 * Menghasilkan tautan /undangan/:token yang bisa dibuka penerima.
 */
rooms.post('/:code/invite', async (c) => {
  const user = await getAuthenticatedUser(c)
  if (!user) throw new AppError('AUTH_REQUIRED', 'Masuk dengan Google dulu untuk mengundang teman.')
  const code = RoomCodeSchema.parse(c.req.param('code'))
  const input = CreateInviteInputSchema.parse(await readJson(c))
  const db = createDb(c.env.DB)
  const now = Date.now()

  const roomRows = await db.select().from(schema.rooms).where(eq(schema.rooms.code, code)).limit(1)
  const room = roomRows[0]
  if (!room) throw new AppError('ROOM_NOT_FOUND', 'Room tidak ditemukan.')
  if (room.status === 'ended' || room.status === 'expired' || room.expiresAt <= now) {
    throw new AppError('ROOM_ENDED', 'Room ini sudah berakhir.')
  }
  if (input.friendUserId === user.id) {
    throw new AppError('BAD_REQUEST', 'Tidak bisa mengundang diri sendiri.')
  }

  const friendRows = await db
    .select({ id: schema.users.id, name: schema.users.name })
    .from(schema.users)
    .where(eq(schema.users.id, input.friendUserId))
    .limit(1)
  const friend = friendRows[0]
  if (!friend) throw new AppError('NOT_FOUND', 'Teman tidak ditemukan.')

  const friendshipRows = await db
    .select({ id: schema.friends.id })
    .from(schema.friends)
    .where(
      and(
        eq(schema.friends.status, 'accepted'),
        or(
          and(eq(schema.friends.requesterId, user.id), eq(schema.friends.addresseeId, input.friendUserId)),
          and(eq(schema.friends.requesterId, input.friendUserId), eq(schema.friends.addresseeId, user.id)),
        ),
      ),
    )
    .limit(1)
  if (!friendshipRows[0]) {
    throw new AppError('BAD_REQUEST', 'Hanya bisa mengundang teman yang sudah berteman.')
  }

  const existingRows = await db
    .select()
    .from(schema.roomInvites)
    .where(
      and(
        eq(schema.roomInvites.roomId, room.id),
        eq(schema.roomInvites.inviteeUserId, input.friendUserId),
        eq(schema.roomInvites.status, 'pending'),
      ),
    )
    .limit(1)

  let token = existingRows[0]?.token
  let inviteId = existingRows[0]?.id
  if (!token || !inviteId) {
    inviteId = newId('inv')
    token = `${newId('tok')}${newId('tok')}`.replace(/-/g, '').slice(0, 32)
    await db.insert(schema.roomInvites).values({
      id: inviteId,
      roomId: room.id,
      inviterUserId: user.id,
      inviteeUserId: input.friendUserId,
      token,
      status: 'pending',
      createdAt: now,
      expiresAt: now + LIMITS.ROOM_TTL_MS,
    })
  }

  const baseUrl = c.env.APP_URL || new URL(c.req.url).origin
  const data: CreateInviteResponse = {
    inviteId,
    token,
    inviteUrl: `${baseUrl.replace(/\/+$/, '')}/undangan/${token}`,
    inviteeName: friend.name,
  }
  return ok(c, data, 201)
})

/**
 * POST /api/rooms/:code/remote-shutter : picu rana dari HP host (QR remote shutter).
 * Token peserta host dikirim di body `{ token }` atau header Authorization Bearer.
 */
rooms.post('/:code/remote-shutter', async (c) => {
  const code = RoomCodeSchema.parse(c.req.param('code'))
  const body = (await readJson(c)) as { token?: unknown } | null
  const bearer = c.req.header('authorization')?.replace(/^Bearer\s+/i, '').trim()
  const token =
    typeof body?.token === 'string' && body.token.length > 0
      ? body.token
      : bearer && bearer.length > 0
        ? bearer
        : null
  if (!token) {
    throw new AppError('INVALID_TOKEN', 'Token remote shutter tidak ditemukan. Buat QR baru dari host.')
  }
  const secret = resolveParticipantSecret(c.env.PARTICIPANT_TOKEN_SECRET, c.env.APP_ENV)
  const identity = await verifyParticipantToken(token, secret)
  if (!identity || identity.roomCode !== code) {
    throw new AppError('INVALID_TOKEN', 'Token remote shutter tidak valid atau kedaluwarsa.')
  }
  if (identity.role !== 'host') {
    throw new AppError('FORBIDDEN', 'Remote shutter hanya bisa dipakai oleh host room.')
  }
  const now = Date.now()
  if (shutterLastAt.size > 500) shutterLastAt.clear()
  const last = shutterLastAt.get(identity.key) ?? 0
  if (now - last < 250) {
    throw new AppError('RATE_LIMITED', 'Terlalu cepat. Tunggu sebentar sebelum menjepret lagi.')
  }
  shutterLastAt.set(identity.key, now)

  const stub = c.env.ROOMS.get(c.env.ROOMS.idFromName(code))
  const response = await stub.fetch(
    new Request('https://room.internal/internal/remote-shutter', { method: 'POST' }),
  )
  const result = (await response.json()) as { active?: boolean }
  if (!result.active) {
    throw new AppError('SESSION_NOT_ACTIVE', 'Belum ada sesi foto yang berjalan di room ini.')
  }
  return ok(c, { triggered: true })
})

/**
 * GET /api/rooms/:code/ws : upgrade WebSocket, diteruskan ke RoomDO.
 * Token peserta dikirim lewat query string (`?token=...`) karena browser
 * tidak bisa menetapkan header Authorization pada WebSocket.
 */
rooms.get('/:code/ws', async (c) => {
  const code = RoomCodeSchema.parse(c.req.param('code'))
  const token = c.req.query('token')
  if (!token) throw new AppError('INVALID_TOKEN', 'Token peserta wajib disertakan.')

  const stub = c.env.ROOMS.get(c.env.ROOMS.idFromName(code))
  return stub.fetch(c.req.raw)
})
