import { Hono } from 'hono'
import {
  LIMITS,
  MS_PER_DAY,
  RoomConfigObjectSchema,
  type SessionDetailResponse,
  type SessionPhotoDto,
  type UploadShotResponse,
} from '@barengbooth/shared'
import type { Env } from '../env'
import { AppError, ok } from '../lib/errors'
import { newId } from '../lib/ids'
import { authenticateParticipant } from '../lib/participant-auth'

export const sessions = new Hono<{ Bindings: Env }>()

type PhotoSessionRow = {
  id: string
  room_id: string | null
  layout_id: string
  composition_mode: string
  shots_count: number
  countdown_seconds: number
  interval_seconds: number
  config_json: string
  status: string
  started_at: number
  completed_at: number | null
}

type SessionPhotoRow = {
  id: string
  participant_key: string
  shot_index: number
  r2_key: string
}

function fallbackConfig(row: PhotoSessionRow) {
  const stored = (() => {
    try {
      const parsed = RoomConfigObjectSchema.safeParse(JSON.parse(row.config_json))
      return parsed.success ? parsed.data : null
    } catch {
      return null
    }
  })()
  if (stored) return stored
  return RoomConfigObjectSchema.parse({
    layoutId: row.layout_id,
    compositionMode: row.composition_mode === 'individual' ? 'individual' : 'split',
    backgroundId: 'original',
    templateId: null,
    borderId: null,
    shotsCount: row.shots_count,
    countdownSeconds: row.countdown_seconds,
    intervalSeconds: row.interval_seconds,
    filterId: 'original',
    mirror: true,
    rtcEnabled: false,
  })
}

const isJpeg = (buffer: ArrayBuffer): boolean => {
  const bytes = new Uint8Array(buffer, 0, Math.min(3, buffer.byteLength))
  return bytes.length === 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
}

/** POST /api/sessions/:sessionId/shots/:shotIndex : unggah satu jepretan peserta. */
sessions.post('/:sessionId/shots/:shotIndex', async (c) => {
  const identity = await authenticateParticipant(c, c.env)
  const sessionId = c.req.param('sessionId')
  const shotIndex = Number(c.req.param('shotIndex'))
  if (!Number.isInteger(shotIndex) || shotIndex < 0 || shotIndex > LIMITS.SHOTS_MAX - 1) {
    throw new AppError('BAD_REQUEST', 'Indeks jepretan tidak valid.')
  }

  const row = await c.env.DB.prepare(
    `SELECT id, room_id, layout_id, composition_mode, shots_count, countdown_seconds,
            interval_seconds, config_json, status, started_at, completed_at
     FROM photo_sessions WHERE id = ? LIMIT 1`,
  )
    .bind(sessionId)
    .first<PhotoSessionRow>()
  if (!row) throw new AppError('SESSION_NOT_FOUND', 'Sesi foto tidak ditemukan.')
  if (row.room_id !== identity.roomId) {
    throw new AppError('FORBIDDEN', 'Sesi ini bukan milik room kamu.')
  }
  if (row.status !== 'capturing') {
    throw new AppError('SESSION_NOT_ACTIVE', 'Sesi foto sudah selesai.')
  }
  if (shotIndex >= row.shots_count) {
    throw new AppError('BAD_REQUEST', 'Indeks jepretan melebihi jumlah jepretan sesi.')
  }
  const deadline =
    row.started_at +
    (row.countdown_seconds + Math.max(0, row.shots_count - 1) * row.interval_seconds) * 1000 +
    LIMITS.UPLOAD_DEADLINE_MS
  if (Date.now() > deadline) {
    throw new AppError('SESSION_NOT_ACTIVE', 'Batas waktu unggah sesi ini sudah lewat.')
  }

  const existing = await c.env.DB.prepare(
    'SELECT id, participant_key, shot_index, r2_key FROM session_photos WHERE session_id = ? AND shot_index = ? AND participant_key = ? LIMIT 1',
  )
    .bind(sessionId, shotIndex, identity.key)
    .first<SessionPhotoRow>()
  if (existing) {
    const data: UploadShotResponse = {
      sessionId,
      shotIndex,
      participantKey: identity.key,
      photoId: existing.id,
      r2Key: existing.r2_key,
    }
    return ok(c, data)
  }

  const contentType = (c.req.header('content-type') ?? '').toLowerCase()
  if (!contentType.startsWith('image/jpeg')) {
    throw new AppError('UNSUPPORTED_MEDIA_TYPE', 'Foto harus dikirim sebagai image/jpeg.')
  }
  let buffer: ArrayBuffer
  try {
    buffer = await c.req.arrayBuffer()
  } catch {
    throw new AppError('BAD_REQUEST', 'Body foto tidak bisa dibaca.')
  }
  if (buffer.byteLength === 0) throw new AppError('BAD_REQUEST', 'Foto kosong.')
  if (buffer.byteLength > LIMITS.SHOT_MAX_BYTES) {
    throw new AppError(
      'UPLOAD_TOO_LARGE',
      `Ukuran foto melebihi batas ${Math.round(LIMITS.SHOT_MAX_BYTES / (1024 * 1024))} MB.`,
    )
  }
  if (!isJpeg(buffer)) {
    throw new AppError('UNSUPPORTED_MEDIA_TYPE', 'Isi file bukan JPEG yang valid.')
  }

  const safeKey = identity.key.replace(/[^a-zA-Z0-9_-]/g, '-')
  const r2Key = `rooms/${identity.roomId}/sessions/${sessionId}/${safeKey}/shot-${shotIndex}.jpg`
  try {
    await c.env.BUCKET_PRIVATE.put(r2Key, buffer, {
      httpMetadata: { contentType: 'image/jpeg' },
      customMetadata: {
        sessionId,
        participantKey: identity.key,
        shotIndex: String(shotIndex),
      },
    })
  } catch (error) {
    console.error('Gagal menyimpan foto ke R2', error)
    throw new AppError('SERVICE_UNAVAILABLE', 'Penyimpanan foto sedang bermasalah. Coba lagi.')
  }

  const now = Date.now()
  const photoId = newId('pht')
  await c.env.DB.prepare(
    `INSERT OR IGNORE INTO session_photos
      (id, session_id, shot_index, participant_key, participant_id, r2_key, mime, width, height, size_bytes, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, 'image/jpeg', NULL, NULL, ?, ?, ?)`,
  )
    .bind(
      photoId,
      sessionId,
      shotIndex,
      identity.key,
      identity.sub,
      r2Key,
      buffer.byteLength,
      now,
      now + LIMITS.RAW_RETENTION_DAYS * MS_PER_DAY,
    )
    .run()

  const stored = await c.env.DB.prepare(
    'SELECT id, participant_key, shot_index, r2_key FROM session_photos WHERE session_id = ? AND shot_index = ? AND participant_key = ? LIMIT 1',
  )
    .bind(sessionId, shotIndex, identity.key)
    .first<SessionPhotoRow>()
  const finalPhotoId = stored?.id ?? photoId

  try {
    const stub = c.env.ROOMS.get(c.env.ROOMS.idFromName(identity.roomCode))
    await stub.fetch(
      new Request('https://room.internal/internal/shot-uploaded', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          participantKey: identity.key,
          shotIndex,
          photoId: finalPhotoId,
        }),
      }),
    )
  } catch (error) {
    console.error('Gagal memberi tahu RoomDO tentang unggahan', error)
  }

  const data: UploadShotResponse = {
    sessionId,
    shotIndex,
    participantKey: identity.key,
    photoId: finalPhotoId,
    r2Key,
  }
  return ok(c, data, 201)
})

/** GET /api/sessions/:sessionId : detail sesi & daftar foto (untuk hasil/pemulihan). */
sessions.get('/:sessionId', async (c) => {
  const identity = await authenticateParticipant(c, c.env)
  const sessionId = c.req.param('sessionId')
  const row = await c.env.DB.prepare(
    `SELECT id, room_id, layout_id, composition_mode, shots_count, countdown_seconds,
            interval_seconds, config_json, status, started_at, completed_at
     FROM photo_sessions WHERE id = ? LIMIT 1`,
  )
    .bind(sessionId)
    .first<PhotoSessionRow>()
  if (!row) throw new AppError('SESSION_NOT_FOUND', 'Sesi foto tidak ditemukan.')
  if (row.room_id !== identity.roomId) {
    throw new AppError('FORBIDDEN', 'Sesi ini bukan milik room kamu.')
  }

  const photosResult = await c.env.DB.prepare(
    'SELECT id, participant_key, shot_index, r2_key FROM session_photos WHERE session_id = ? ORDER BY shot_index ASC, participant_key ASC',
  )
    .bind(sessionId)
    .all<SessionPhotoRow>()
  const photos: SessionPhotoDto[] = (photosResult.results ?? []).map((item) => ({
    photoId: item.id,
    participantKey: item.participant_key,
    shotIndex: item.shot_index,
    r2Key: item.r2_key,
  }))

  const data: SessionDetailResponse = {
    sessionId,
    roomId: row.room_id ?? '',
    status: row.status === 'completed' || row.status === 'abandoned' ? row.status : 'capturing',
    layoutId: row.layout_id,
    compositionMode: row.composition_mode === 'individual' ? 'individual' : 'split',
    shotsCount: row.shots_count,
    config: fallbackConfig(row),
    photos,
    startedAt: row.started_at,
    completedAt: row.completed_at,
  }
  return ok(c, data)
})
