import { DurableObject } from 'cloudflare:workers'
import { ZodError } from 'zod'
import {
  ClientWsMessageSchema,
  DEFAULT_ROOM_CONFIG,
  LIMITS,
  RoomConfigSchema,
  mergeRoomConfig,
  type ActiveSession,
  type ApiErrorCode,
  type ClientWsMessage,
  type Participant,
  type ParticipantRole,
  type RoomConfig,
  type RoomStatus,
  type RoomSummary,
  type ScheduledShot,
  type ServerPayload,
  type ServerWsMessage,
  type ServerWsMessageType,
} from '@barengbooth/shared'
import type { Env } from '../env'
import { AppError } from '../lib/errors'
import { newId } from '../lib/ids'
import {
  resolveParticipantSecret,
  verifyParticipantToken,
  type ParticipantTokenPayload,
} from '../lib/tokens'

/** Attachment yang disimpan per WebSocket (maks 2 KB). */
type WsAttachment = {
  key: string
  participantId: string
  roomId: string
  role: ParticipantRole
  registered: boolean
}

type ParticipantRow = {
  key: string
  participant_id: string
  display_name: string
  role: string
  ready: number
  mic: number
  cam: number
  online: number
  joined_at: number
}

type MetaInitBody = {
  roomId?: string
  code?: string
  name?: string | null
  hostKey?: string
  maxParticipants?: number
}

type RateWindow = { windowStart: number; count: number }

type SessionStateRow = {
  session_id: string
  status: string
  started_at: number
  config_json: string
  shots_json: string
  upload_deadline_ms: number
}

type ShotUploadedBody = {
  sessionId?: string
  participantKey?: string
  shotIndex?: number
  photoId?: string | null
}

const ROOM_CLEANUP_AFTER_MS = 60 * 60 * 1000
const HOST_MIGRATION_DELAY_MS = 20_000

/**
 * RoomDO : satu room = satu Durable Object (SQLite-backed).
 *
 * Tanggung jawab saat ini (Fondasi / Fase 0):
 * - Upgrade WebSocket dengan verifikasi token peserta.
 * - Menyimpan peserta online, status siap, mic/cam, konfigurasi room.
 * - Relay signaling WebRTC (offer/answer/ice) & emote.
 * - Ping/pong untuk sinkronisasi jam klien.
 *
 * Fase 3 akan menambahkan state machine sesi foto tersinkron
 * (`session.start`, `session.scheduled`, upload shot, finalisasi D1, dll.).
 */
export class RoomDO extends DurableObject<Env> {
  private readonly sql: SqlStorage

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    this.migrate()
  }

  // -------------------------------------------------------------------------
  // Setup & storage helpers
  // -------------------------------------------------------------------------

  private migrate(): void {
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )
    `)
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS participants (
        key TEXT PRIMARY KEY,
        participant_id TEXT NOT NULL,
        display_name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'member',
        ready INTEGER NOT NULL DEFAULT 0,
        mic INTEGER NOT NULL DEFAULT 1,
        cam INTEGER NOT NULL DEFAULT 1,
        online INTEGER NOT NULL DEFAULT 0,
        joined_at INTEGER NOT NULL
      )
    `)
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS session_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        session_id TEXT NOT NULL,
        status TEXT NOT NULL,
        started_at INTEGER NOT NULL,
        config_json TEXT NOT NULL,
        shots_json TEXT NOT NULL,
        upload_deadline_ms INTEGER NOT NULL
      )
    `)
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS session_uploads (
        session_id TEXT NOT NULL,
        participant_key TEXT NOT NULL,
        shot_index INTEGER NOT NULL,
        photo_id TEXT,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (session_id, participant_key, shot_index)
      )
    `)
  }

  private getMeta(key: string): string | null {
    const rows = this.sql
      .exec<{ value: string }>('SELECT value FROM meta WHERE key = ?', key)
      .toArray()
    return rows[0]?.value ?? null
  }

  private setMeta(key: string, value: string): void {
    this.sql.exec(
      'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      key,
      value,
    )
  }

  private get roomId(): string | null {
    return this.getMeta('roomId')
  }

  private get roomStatus(): RoomStatus {
    const value = this.getMeta('status')
    return value === 'active' || value === 'ended' || value === 'expired' || value === 'waiting'
      ? value
      : 'waiting'
  }

  private get hostKey(): string | null {
    return this.getMeta('hostKey')
  }

  private get roomConfig(): RoomConfig {
    const raw = this.getMeta('config')
    if (raw) {
      try {
        const parsed = RoomConfigSchema.safeParse(JSON.parse(raw))
        if (parsed.success) return parsed.data
      } catch {
        // Abaikan konfigurasi rusak dan pakai default.
      }
    }
    return DEFAULT_ROOM_CONFIG
  }

  private getSessionRow(): SessionStateRow | null {
    const rows = this.sql
      .exec<SessionStateRow>(
        'SELECT session_id, status, started_at, config_json, shots_json, upload_deadline_ms FROM session_state WHERE id = 1',
      )
      .toArray()
    return rows[0] ?? null
  }

  private parseShots(row: SessionStateRow): ScheduledShot[] {
    try {
      const parsed = JSON.parse(row.shots_json) as unknown
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (shot): shot is ScheduledShot =>
            typeof shot === 'object' &&
            shot !== null &&
            typeof (shot as ScheduledShot).index === 'number' &&
            typeof (shot as ScheduledShot).at === 'number',
        )
      }
    } catch {
      // Abaikan jadwal rusak.
    }
    return []
  }

  private get scheduledSession(): ActiveSession | null {
    const row = this.getSessionRow()
    if (!row) return null
    const shots = this.parseShots(row)
    const firstAt = shots[0]?.at ?? row.started_at
    return {
      sessionId: row.session_id,
      status: Date.now() < firstAt ? 'arming' : 'capturing',
      shots,
      startedAt: row.started_at,
    }
  }

  private listParticipantRows(): ParticipantRow[] {
    return this.sql
      .exec<ParticipantRow>(
        'SELECT key, participant_id, display_name, role, ready, mic, cam, online, joined_at FROM participants ORDER BY joined_at ASC, key ASC',
      )
      .toArray()
  }

  private rowToParticipant(row: ParticipantRow): Participant {
    return {
      key: row.key,
      participantId: row.participant_id,
      displayName: row.display_name,
      role: row.role === 'host' ? 'host' : 'member',
      ready: row.ready === 1,
      online: row.online === 1,
      mic: row.mic === 1,
      cam: row.cam === 1,
    }
  }

  private listParticipants(): Participant[] {
    return this.listParticipantRows().map((row) => this.rowToParticipant(row))
  }

  private getParticipant(key: string): Participant | null {
    const rows = this.sql
      .exec<ParticipantRow>(
        'SELECT key, participant_id, display_name, role, ready, mic, cam, online, joined_at FROM participants WHERE key = ?',
        key,
      )
      .toArray()
    const row = rows[0]
    return row ? this.rowToParticipant(row) : null
  }

  private getRole(key: string): ParticipantRole | null {
    const rows = this.sql
      .exec<{ role: string }>('SELECT role FROM participants WHERE key = ?', key)
      .toArray()
    const role = rows[0]?.role
    return role === 'host' || role === 'member' ? role : null
  }

  private buildRoomSummary(): RoomSummary {
    return {
      id: this.roomId ?? 'unknown',
      code: this.getMeta('code') ?? '------',
      name: this.getMeta('name'),
      status: this.roomStatus,
      hostKey: this.hostKey,
      maxParticipants: Number(this.getMeta('maxParticipants') ?? LIMITS.ROOM_MAX_PARTICIPANTS),
    }
  }

  private async updateRoomD1(status: RoomStatus, ended: boolean): Promise<void> {
    const roomId = this.roomId
    if (!roomId) return
    const now = Date.now()
    try {
      if (ended) {
        await this.env.DB.prepare(
          'UPDATE rooms SET status = ?, ended_at = ?, last_activity_at = ? WHERE id = ?',
        )
          .bind(status, now, now, roomId)
          .run()
      } else {
        await this.env.DB.prepare('UPDATE rooms SET last_activity_at = ? WHERE id = ?')
          .bind(now, roomId)
          .run()
      }
    } catch (error) {
      console.error('RoomDO: gagal update D1', error)
    }
  }

  private async initRoom(body: MetaInitBody): Promise<void> {
    const existing = this.roomId
    if (!existing && body.roomId && body.code) {
      this.setMeta('roomId', body.roomId)
      this.setMeta('code', body.code.toUpperCase())
      this.setMeta('status', 'waiting')
      this.setMeta('createdAt', String(Date.now()))
      this.setMeta('config', JSON.stringify(DEFAULT_ROOM_CONFIG))
    }
    if (body.name !== undefined) {
      if (body.name) this.setMeta('name', body.name)
    }
    if (body.hostKey) this.setMeta('hostKey', body.hostKey)
    if (body.maxParticipants && body.maxParticipants > 0) {
      this.setMeta('maxParticipants', String(Math.min(body.maxParticipants, 8)))
    }
  }

  private toTokenIdentity(token: ParticipantTokenPayload): WsAttachment {
    return {
      key: token.key,
      participantId: token.sub,
      roomId: token.roomId,
      role: token.role,
      registered: false,
    }
  }

  // -------------------------------------------------------------------------
  // HTTP entry (dipanggil Worker via stub.fetch)
  // -------------------------------------------------------------------------

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    try {
      if (url.pathname === '/internal/init' && request.method === 'POST') {
        const body = (await request.json()) as MetaInitBody
        await this.initRoom(body)
        return Response.json({ ok: true })
      }
      if (url.pathname === '/internal/shot-uploaded' && request.method === 'POST') {
        const body = (await request.json()) as ShotUploadedBody
        if (
          typeof body.sessionId === 'string' &&
          typeof body.participantKey === 'string' &&
          typeof body.shotIndex === 'number'
        ) {
          await this.handleShotUploaded(
            body.sessionId,
            body.participantKey,
            body.shotIndex,
            typeof body.photoId === 'string' ? body.photoId : null,
          )
        }
        return Response.json({ ok: true })
      }
      if (url.pathname === '/internal/remote-shutter' && request.method === 'POST') {
        const active = Boolean(this.getSessionRow())
        if (active) this.broadcast('remote.shutter', {})
        return Response.json({ ok: true, active })
      }
      if (url.pathname === '/ws' || url.pathname.endsWith('/ws')) {
        return await this.handleWebSocket(request)
      }
      return Response.json(
        { success: false, error: { code: 'NOT_FOUND', message: 'Endpoint DO tidak dikenal.' } },
        { status: 404 },
      )
    } catch (error) {
      console.error('RoomDO fetch error', error)
      return Response.json(
        { success: false, error: { code: 'INTERNAL_ERROR', message: 'Kesalahan pada room.' } },
        { status: 500 },
      )
    }
  }

  private jsonError(code: ApiErrorCode, message: string, status: number): Response {
    return Response.json({ success: false, error: { code, message } }, { status })
  }

  private async handleWebSocket(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return this.jsonError('BAD_REQUEST', 'Permintaan harus berupa upgrade WebSocket.', 426)
    }
    const url = new URL(request.url)
    const token = url.searchParams.get('token')
    if (!token) return this.jsonError('INVALID_TOKEN', 'Token peserta tidak ditemukan.', 401)

    const secret = resolveParticipantSecret(this.env.PARTICIPANT_TOKEN_SECRET, this.env.APP_ENV)
    const identity = await verifyParticipantToken(token, secret)
    if (!identity)
      return this.jsonError('INVALID_TOKEN', 'Token peserta tidak valid atau kedaluwarsa.', 401)

    if (!this.roomId) await this.initRoom({ roomId: identity.roomId, code: identity.roomCode })
    if (this.roomId !== identity.roomId || this.getMeta('code') !== identity.roomCode) {
      return this.jsonError('FORBIDDEN', 'Token bukan untuk room ini.', 403)
    }
    const status = this.roomStatus
    if (status === 'ended' || status === 'expired') {
      return this.jsonError('ROOM_ENDED', 'Room sudah berakhir.', 410)
    }

    const attachment = this.toTokenIdentity(identity)
    // Tab baru dengan identitas sama menggantikan koneksi lama.
    for (const existing of this.ctx.getWebSockets()) {
      const att = existing.deserializeAttachment() as WsAttachment | null
      if (att?.key === attachment.key) {
        try {
          existing.close(4001, 'Digantikan oleh koneksi baru')
        } catch {
          // abaikan
        }
      }
    }

    const pair = new WebSocketPair()
    const client = pair[0]
    const server = pair[1]
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment(attachment)
    return new Response(null, { status: 101, webSocket: client })
  }

  // -------------------------------------------------------------------------
  // WebSocket hibernation handlers
  // -------------------------------------------------------------------------

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string') {
      this.sendError(ws, 'VALIDATION_ERROR', 'Pesan harus berupa teks JSON.')
      return
    }
    if (message.length > LIMITS.WS_MAX_PAYLOAD_BYTES) {
      this.sendError(ws, 'VALIDATION_ERROR', 'Pesan terlalu besar.')
      return
    }
    if (!this.allowMessage(ws)) {
      this.sendError(ws, 'RATE_LIMITED', 'Terlalu banyak pesan. Tunggu sebentar.')
      return
    }

    let raw: unknown
    try {
      raw = JSON.parse(message)
    } catch {
      this.sendError(ws, 'VALIDATION_ERROR', 'JSON tidak valid.')
      return
    }
    const parsed = ClientWsMessageSchema.safeParse(raw)
    if (!parsed.success) {
      this.sendError(ws, 'VALIDATION_ERROR', 'Format pesan tidak dikenali.')
      return
    }
    const msg = parsed.data
    const att = ws.deserializeAttachment() as WsAttachment | null
    if (!att) {
      ws.close(1008, 'Sesi tidak dikenal')
      return
    }

    // Dedupe kiriman ulang klien setelah reconnect (mis. ready.set / session.start).
    const seen = this.getSeenIds(ws)
    if (seen.has(msg.id)) {
      if (msg.type !== 'ping') this.send(ws, 'ack', { ref: msg.id })
      return
    }

    try {
      await this.dispatch(ws, att, msg)
      this.rememberSeenId(seen, msg.id)
    } catch (error) {
      if (error instanceof AppError) {
        this.sendError(ws, error.code, error.message, msg.id)
        return
      }
      console.error('RoomDO message error', error)
      this.sendError(ws, 'INTERNAL_ERROR', 'Terjadi kesalahan di room.', msg.id)
    }
  }

  async webSocketClose(
    ws: WebSocket,
    _code: number,
    _reason: string,
    _wasClean: boolean,
  ): Promise<void> {
    this.seenMessages.delete(ws)
    const att = ws.deserializeAttachment() as WsAttachment | null
    if (!att) return
    // Jika masih ada koneksi lain untuk key yang sama (tab baru), jangan tandai offline.
    if (this.hasOtherSocket(att.key, ws)) return
    this.markOffline(att.key)
  }

  async webSocketError(ws: WebSocket, _error: unknown): Promise<void> {
    this.seenMessages.delete(ws)
    const att = ws.deserializeAttachment() as WsAttachment | null
    if (!att) return
    if (this.hasOtherSocket(att.key, ws)) return
    this.markOffline(att.key)
  }

  async alarm(): Promise<void> {
    const now = Date.now()

    const pendingRaw = this.getMeta('pendingHostXfer')
    if (pendingRaw) {
      try {
        const pending = JSON.parse(pendingRaw) as { fromKey?: string; toKey?: string; at?: number }
        if (typeof pending.at === 'number' && now >= pending.at) {
          this.setMeta('pendingHostXfer', '')
          const from = pending.fromKey ? this.getParticipant(pending.fromKey) : null
          const to = pending.toKey ? this.getParticipant(pending.toKey) : null
          if (
            pending.fromKey &&
            pending.toKey &&
            this.hostKey === pending.fromKey &&
            from &&
            !from.online &&
            to &&
            to.online
          ) {
            this.transferHost(pending.fromKey, pending.toKey)
          }
        }
      } catch {
        this.setMeta('pendingHostXfer', '')
      }
    }

    const session = this.getSessionRow()
    if (session && now >= session.upload_deadline_ms) {
      await this.finalizeSession('deadline_habis')
    }

    const sockets = this.ctx.getWebSockets()
    if (this.getSessionRow() || sockets.length > 0) {
      this.scheduleAlarm()
      return
    }

    const status = this.roomStatus
    if (status === 'waiting' || status === 'active') {
      this.setMeta('status', 'expired')
      this.setMeta('closedAt', String(now))
      await this.updateRoomD1('expired', true)
    } else if (status === 'ended' || status === 'expired') {
      const closedAt = Number(this.getMeta('closedAt') ?? '0')
      if (closedAt > 0 && now - closedAt >= ROOM_CLEANUP_AFTER_MS) {
        await this.ctx.storage.deleteAll()
      } else {
        this.ctx.storage.setAlarm(now + ROOM_CLEANUP_AFTER_MS)
      }
    }
  }

  // -------------------------------------------------------------------------
  // Dispatch pesan klien
  // -------------------------------------------------------------------------

  private async dispatch(ws: WebSocket, att: WsAttachment, msg: ClientWsMessage): Promise<void> {
    if (msg.type === 'ping') {
      this.send(ws, 'pong', { clientTime: msg.payload.clientTime, serverTime: Date.now() })
      return
    }
    if (msg.type === 'hello') {
      await this.handleHello(ws, att, msg.payload.participantToken, msg.payload.displayName)
      return
    }
    if (!att.registered) {
      throw new AppError('AUTH_REQUIRED', 'Kirim pesan hello terlebih dahulu.')
    }

    switch (msg.type) {
      case 'ready.set': {
        this.sql.exec(
          'UPDATE participants SET ready = ? WHERE key = ?',
          msg.payload.ready ? 1 : 0,
          att.key,
        )
        this.broadcast('participant.updated', { key: att.key, patch: { ready: msg.payload.ready } })
        this.send(ws, 'ack', { ref: msg.id })
        break
      }
      case 'config.update': {
        this.assertHost(att.key)
        const current = this.roomConfig
        let next: RoomConfig
        try {
          next = mergeRoomConfig(current, msg.payload.config)
        } catch (error) {
          if (error instanceof ZodError) {
            throw new AppError(
              'VALIDATION_ERROR',
              error.issues[0]?.message ?? 'Pengaturan room tidak valid.',
            )
          }
          throw error
        }
        this.setMeta('config', JSON.stringify(next))
        this.scheduleAlarm()
        this.broadcast('config.updated', { config: next, updatedBy: att.key })
        this.send(ws, 'ack', { ref: msg.id })
        break
      }
      case 'rtc.state': {
        this.sql.exec(
          'UPDATE participants SET mic = ?, cam = ? WHERE key = ?',
          msg.payload.mic ? 1 : 0,
          msg.payload.cam ? 1 : 0,
          att.key,
        )
        this.broadcast('rtc.state', {
          from: att.key,
          mic: msg.payload.mic,
          cam: msg.payload.cam,
        })
        break
      }
      case 'rtc.offer':
      case 'rtc.answer': {
        const target = this.findSocket(msg.payload.to, ws)
        if (!target)
          throw new AppError('NOT_FOUND', 'Peserta tujuan tidak ditemukan atau sedang offline.')
        if (msg.type === 'rtc.offer') {
          this.send(target, 'rtc.offer', { from: att.key, sdp: msg.payload.sdp })
        } else {
          this.send(target, 'rtc.answer', { from: att.key, sdp: msg.payload.sdp })
        }
        break
      }
      case 'rtc.ice': {
        const target = this.findSocket(msg.payload.to, ws)
        if (!target)
          throw new AppError('NOT_FOUND', 'Peserta tujuan tidak ditemukan atau sedang offline.')
        this.send(target, 'rtc.ice', {
          from: att.key,
          candidate: msg.payload.candidate as unknown as Record<string, unknown>,
        })
        break
      }
      case 'emote': {
        const now = Date.now()
        const last = this.lastEmoteAt.get(att.key) ?? 0
        if (now - last < 1000)
          throw new AppError('RATE_LIMITED', 'Emote terlalu cepat. Tunggu sebentar.')
        this.lastEmoteAt.set(att.key, now)
        this.broadcast('emote', { from: att.key, emoji: msg.payload.emoji })
        break
      }
      case 'participant.kick': {
        this.assertHost(att.key)
        if (msg.payload.key === att.key)
          throw new AppError('BAD_REQUEST', 'Host tidak bisa mengeluarkan diri sendiri.')
        const target = this.findSocket(msg.payload.key)
        if (!target) throw new AppError('NOT_FOUND', 'Peserta tidak ditemukan.')
        this.sql.exec('DELETE FROM participants WHERE key = ?', msg.payload.key)
        await this.markParticipantLeftD1(msg.payload.key)
        this.send(target, 'kicked', { reason: 'host_kicked' })
        try {
          target.close(4003, 'Dikeluarkan oleh host')
        } catch {
          // abaikan
        }
        break
      }
      case 'host.transfer': {
        this.assertHost(att.key)
        const targetRow = this.getParticipant(msg.payload.key)
        if (!targetRow) throw new AppError('NOT_FOUND', 'Peserta tidak ditemukan.')
        this.transferHost(att.key, msg.payload.key)
        break
      }
      case 'room.end': {
        this.assertHost(att.key)
        await this.endRoom('host_ended')
        break
      }
      case 'leave': {
        this.sql.exec('DELETE FROM participants WHERE key = ?', att.key)
        await this.markParticipantLeftD1(att.key)
        this.broadcast('participant.left', { key: att.key, reason: 'left' }, att.key)
        ws.close(1000, 'Keluar dari room')
        break
      }
      case 'session.start': {
        await this.startSession(att, msg.payload.force === true)
        this.send(ws, 'ack', { ref: msg.id })
        break
      }
      case 'session.cancel': {
        await this.cancelSession(att)
        this.send(ws, 'ack', { ref: msg.id })
        break
      }
      case 'session.retake': {
        await this.startSession(att, true)
        this.send(ws, 'ack', { ref: msg.id })
        break
      }
      case 'shot.uploaded': {
        await this.handleShotUploaded(msg.payload.sessionId, att.key, msg.payload.shotIndex, null)
        this.send(ws, 'ack', { ref: msg.id })
        break
      }
      default: {
        // Semua tipe sudah ditangani di atas.
        break
      }
    }
  }

  private async handleHello(
    ws: WebSocket,
    att: WsAttachment,
    token: string,
    displayName?: string,
  ): Promise<void> {
    const secret = resolveParticipantSecret(this.env.PARTICIPANT_TOKEN_SECRET, this.env.APP_ENV)
    const identity = await verifyParticipantToken(token, secret)
    if (!identity || identity.key !== att.key || identity.roomId !== att.roomId) {
      this.sendError(ws, 'INVALID_TOKEN', 'Token peserta tidak valid.')
      ws.close(1008, 'Token tidak valid')
      return
    }
    const now = Date.now()
    this.sql.exec(
      `INSERT INTO participants (key, participant_id, display_name, role, ready, mic, cam, online, joined_at)
       VALUES (?, ?, ?, ?, 0, 1, 1, 1, ?)
       ON CONFLICT(key) DO UPDATE SET
         display_name = excluded.display_name,
         online = 1`,
      identity.key,
      identity.sub,
      displayName ?? identity.displayName,
      identity.role,
      now,
    )
    const registered: WsAttachment = { ...att, registered: true }
    ws.serializeAttachment(registered)

    const pendingRaw = this.getMeta('pendingHostXfer')
    if (pendingRaw) {
      try {
        const pending = JSON.parse(pendingRaw) as { fromKey?: string }
        if (pending.fromKey === identity.key) this.setMeta('pendingHostXfer', '')
      } catch {
        this.setMeta('pendingHostXfer', '')
      }
    }

    const participants = this.listParticipants()
    const self = participants.find((p) => p.key === att.key)
    if (!self) {
      this.sendError(ws, 'INTERNAL_ERROR', 'Gagal mendaftarkan peserta.')
      return
    }
    this.send(ws, 'room.state', {
      room: this.buildRoomSummary(),
      self,
      participants,
      config: this.roomConfig,
      session: this.scheduledSession,
    })
    this.broadcast('participant.joined', { participant: self }, att.key)
    this.scheduleAlarm()
    await this.markParticipantRejoinedD1(identity.key)
    await this.updateRoomD1(this.roomStatus, false)
  }

  // -------------------------------------------------------------------------
  // Aksi room
  // -------------------------------------------------------------------------

  private async startSession(att: WsAttachment, force: boolean): Promise<void> {
    this.assertHost(att.key)
    const status = this.roomStatus
    if (status === 'ended' || status === 'expired') {
      throw new AppError('ROOM_ENDED', 'Room sudah berakhir.')
    }
    if (this.getSessionRow()) {
      throw new AppError('SESSION_ALREADY_ACTIVE', 'Masih ada sesi foto yang berjalan.')
    }
    const online = this.listParticipants().filter((p) => p.online)
    if (online.length === 0) {
      throw new AppError('BAD_REQUEST', 'Tidak ada peserta online di room ini.')
    }
    if (!force && online.some((p) => !p.ready)) {
      throw new AppError(
        'BAD_REQUEST',
        'Semua peserta harus menandai siap dulu, atau mulai paksa dari host.',
      )
    }

    const config = this.roomConfig
    const now = Date.now()
    const firstAt = now + config.countdownSeconds * 1000 + 500
    const shots: ScheduledShot[] = Array.from({ length: config.shotsCount }, (_, index) => ({
      index,
      at: firstAt + index * config.intervalSeconds * 1000,
    }))
    const lastAt = shots[shots.length - 1]?.at ?? firstAt
    const uploadDeadlineMs = Math.min(
      lastAt + LIMITS.UPLOAD_DEADLINE_MS,
      now + LIMITS.SESSION_MAX_DURATION_MS,
    )
    const sessionId = newId('ses')

    this.sql.exec(
      `INSERT INTO session_state (id, session_id, status, started_at, config_json, shots_json, upload_deadline_ms)
       VALUES (1, ?, 'arming', ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         session_id = excluded.session_id,
         status = excluded.status,
         started_at = excluded.started_at,
         config_json = excluded.config_json,
         shots_json = excluded.shots_json,
         upload_deadline_ms = excluded.upload_deadline_ms`,
      sessionId,
      now,
      JSON.stringify(config),
      JSON.stringify(shots),
      uploadDeadlineMs,
    )
    this.setMeta('status', 'active')
    await this.persistNewPhotoSession(sessionId, config, now)

    this.broadcast('session.scheduled', {
      sessionId,
      config,
      shots,
      serverTime: now,
      uploadDeadlineMs,
    })
    this.broadcast('session.arming', { sessionId, startsAt: firstAt })
    await this.updateRoomD1('active', false)
    this.scheduleAlarm()
  }

  private async cancelSession(att: WsAttachment): Promise<void> {
    this.assertHost(att.key)
    const row = this.getSessionRow()
    if (!row) throw new AppError('SESSION_NOT_ACTIVE', 'Tidak ada sesi foto yang sedang berjalan.')
    try {
      await this.env.DB.prepare(
        "UPDATE photo_sessions SET status = 'abandoned', completed_at = ? WHERE id = ? AND status = 'capturing'",
      )
        .bind(Date.now(), row.session_id)
        .run()
    } catch (error) {
      console.error('RoomDO: gagal membatalkan sesi di D1', error)
    }
    this.sql.exec('DELETE FROM session_state WHERE id = 1')
    this.sql.exec('UPDATE participants SET ready = 0')
    this.broadcast('session.failed', { reason: 'Sesi dibatalkan oleh host.' })
    for (const participant of this.listParticipants()) {
      this.broadcast('participant.updated', { key: participant.key, patch: { ready: false } })
    }
    this.scheduleAlarm()
  }

  private async handleShotUploaded(
    sessionId: string,
    participantKey: string,
    shotIndex: number,
    photoId: string | null,
  ): Promise<void> {
    const row = this.getSessionRow()
    if (!row || row.session_id !== sessionId) return
    const shots = this.parseShots(row)
    if (shotIndex < 0 || shotIndex >= shots.length) return
    const now = Date.now()
    this.sql.exec(
      'INSERT OR IGNORE INTO session_uploads (session_id, participant_key, shot_index, photo_id, created_at) VALUES (?, ?, ?, ?, ?)',
      sessionId,
      participantKey,
      shotIndex,
      photoId,
      now,
    )

    const keys = this.listParticipants().map((participant) => participant.key)
    const uploadedRows = this.sql
      .exec<{ participant_key: string }>(
        'SELECT participant_key FROM session_uploads WHERE session_id = ? AND shot_index = ?',
        sessionId,
        shotIndex,
      )
      .toArray()
    const uploadedSet = new Set(uploadedRows.map((item) => item.participant_key))
    this.broadcast('shot.status', {
      sessionId,
      shotIndex,
      uploaded: keys.filter((key) => uploadedSet.has(key)),
      missing: keys.filter((key) => !uploadedSet.has(key)),
    })

    const countRow = this.sql
      .exec<{ total: number }>(
        'SELECT COUNT(*) AS total FROM session_uploads WHERE session_id = ?',
        sessionId,
      )
      .toArray()[0]
    const totalNeeded = keys.length * shots.length
    if (totalNeeded > 0 && Number(countRow?.total ?? 0) >= totalNeeded) {
      await this.finalizeSession('semua_terunggah')
    }
  }

  private async finalizeSession(reason: string): Promise<void> {
    const row = this.getSessionRow()
    if (!row) return
    const sessionId = row.session_id
    let photos: Array<{
      participantKey: string
      shotIndex: number
      photoId: string
      r2Key: string
    }> = []
    try {
      const result = await this.env.DB.prepare(
        'SELECT id, participant_key, shot_index, r2_key FROM session_photos WHERE session_id = ? ORDER BY shot_index ASC, participant_key ASC',
      )
        .bind(sessionId)
        .all<{ id: string; participant_key: string; shot_index: number; r2_key: string }>()
      photos = (result.results ?? []).map((item) => ({
        participantKey: item.participant_key,
        shotIndex: item.shot_index,
        photoId: item.id,
        r2Key: item.r2_key,
      }))
    } catch (error) {
      console.error('RoomDO: gagal membaca session_photos', error)
    }

    const now = Date.now()
    try {
      await this.env.DB.prepare(
        'UPDATE photo_sessions SET status = ?, completed_at = ? WHERE id = ? AND status = ?',
      )
        .bind(photos.length > 0 ? 'completed' : 'abandoned', now, sessionId, 'capturing')
        .run()
    } catch (error) {
      console.error('RoomDO: gagal menyelesaikan sesi di D1', error)
    }

    this.sql.exec('DELETE FROM session_state WHERE id = 1')
    this.sql.exec('UPDATE participants SET ready = 0')
    for (const participant of this.listParticipants()) {
      this.broadcast('participant.updated', { key: participant.key, patch: { ready: false } })
    }

    if (photos.length > 0) {
      this.broadcast('session.capture_complete', { sessionId, photos })
    } else {
      this.broadcast('session.failed', {
        reason:
          reason === 'deadline_habis'
            ? 'Tidak ada foto yang terunggah sebelum batas waktu. Coba mulai sesi lagi.'
            : 'Sesi berakhir tanpa foto.',
      })
    }
    this.scheduleAlarm()
  }

  private async persistNewPhotoSession(
    sessionId: string,
    config: RoomConfig,
    now: number,
  ): Promise<void> {
    const roomId = this.roomId
    if (!roomId) return
    try {
      await this.env.DB.prepare(
        `INSERT INTO photo_sessions
          (id, room_id, mode, layout_id, composition_mode, background_id, template_id, border_id,
           shots_count, countdown_seconds, interval_seconds, config_json, status, started_at, created_at)
         VALUES (?, ?, 'room', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'capturing', ?, ?)`,
      )
        .bind(
          sessionId,
          roomId,
          config.layoutId,
          config.compositionMode,
          config.backgroundId,
          config.templateId,
          config.borderId,
          config.shotsCount,
          config.countdownSeconds,
          config.intervalSeconds,
          JSON.stringify(config),
          now,
          now,
        )
        .run()
      await this.env.DB.prepare(
        "UPDATE rooms SET status = 'active', started_at = COALESCE(started_at, ?), last_activity_at = ? WHERE id = ?",
      )
        .bind(now, now, roomId)
        .run()
    } catch (error) {
      console.error('RoomDO: gagal menyimpan sesi baru ke D1', error)
    }
  }

  private scheduleAlarm(extraAt?: number): void {
    const now = Date.now()
    const candidates: number[] = []
    if (extraAt && extraAt > now) candidates.push(extraAt)
    const session = this.getSessionRow()
    if (session) candidates.push(session.upload_deadline_ms)
    const pendingRaw = this.getMeta('pendingHostXfer')
    if (pendingRaw) {
      try {
        const pending = JSON.parse(pendingRaw) as { at?: number }
        if (typeof pending.at === 'number' && pending.at > now) candidates.push(pending.at)
      } catch {
        // abaikan
      }
    }
    if (this.ctx.getWebSockets().length > 0) {
      candidates.push(now + LIMITS.ROOM_IDLE_EXPIRE_MS)
    }
    const next = candidates.length > 0 ? Math.min(...candidates) : now + LIMITS.ROOM_IDLE_EXPIRE_MS
    this.ctx.storage.setAlarm(Math.max(next, now + 250))
  }

  private assertHost(key: string): void {
    if (this.hostKey !== key)
      throw new AppError('FORBIDDEN', 'Hanya host room yang dapat melakukan aksi ini.')
  }

  private transferHost(fromKey: string, toKey: string): void {
    if (fromKey === toKey) return
    this.setMeta('pendingHostXfer', '')
    this.sql.exec("UPDATE participants SET role = 'member' WHERE key = ?", fromKey)
    this.sql.exec("UPDATE participants SET role = 'host' WHERE key = ?", toKey)
    this.setMeta('hostKey', toKey)
    this.broadcast('host.changed', { hostKey: toKey })
    this.scheduleAlarm()
  }

  private async endRoom(reason: string): Promise<void> {
    this.setMeta('status', 'ended')
    this.setMeta('closedAt', String(Date.now()))
    await this.updateRoomD1('ended', true)
    this.broadcast('room.ended', { reason })
    for (const socket of this.ctx.getWebSockets()) {
      try {
        socket.close(1000, 'Room berakhir')
      } catch {
        // abaikan
      }
    }
    this.ctx.storage.setAlarm(Date.now() + ROOM_CLEANUP_AFTER_MS)
  }

  private async markParticipantLeftD1(participantKey: string): Promise<void> {
    const roomId = this.roomId
    if (!roomId) return
    const now = Date.now()
    try {
      await this.env.DB.prepare(
        'UPDATE room_participants SET left_at = ?, last_seen_at = ? WHERE room_id = ? AND participant_key = ?',
      )
        .bind(now, now, roomId, participantKey)
        .run()
    } catch (error) {
      console.error('RoomDO: gagal memperbarui left_at peserta di D1', error)
    }
  }

  private async markParticipantRejoinedD1(participantKey: string): Promise<void> {
    const roomId = this.roomId
    if (!roomId) return
    const now = Date.now()
    try {
      await this.env.DB.prepare(
        'UPDATE room_participants SET left_at = NULL, last_seen_at = ? WHERE room_id = ? AND participant_key = ?',
      )
        .bind(now, roomId, participantKey)
        .run()
    } catch (error) {
      console.error('RoomDO: gagal memulihkan left_at peserta di D1', error)
    }
  }

  private markOffline(key: string): void {
    this.sql.exec('UPDATE participants SET online = 0, ready = 0 WHERE key = ?', key)
    this.broadcast('participant.left', { key, reason: 'disconnected' })
    void this.markParticipantLeftD1(key)
    if (this.hostKey === key) {
      const successors = this.listParticipants().filter((p) => p.key !== key && p.online)
      const next = successors[0]
      if (next) {
        // Beri waktu 20 detik sebelum host dipindahkan (PRD §8.4).
        this.setMeta(
          'pendingHostXfer',
          JSON.stringify({
            fromKey: key,
            toKey: next.key,
            at: Date.now() + HOST_MIGRATION_DELAY_MS,
          }),
        )
      }
    }
    this.scheduleAlarm()
  }

  // -------------------------------------------------------------------------
  // Util WebSocket
  // -------------------------------------------------------------------------

  private findSocket(key: string, except?: WebSocket): WebSocket | null {
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except) continue
      const att = ws.deserializeAttachment() as WsAttachment | null
      if (att?.key === key) return ws
    }
    return null
  }

  private hasOtherSocket(key: string, ws: WebSocket): boolean {
    return this.findSocket(key, ws) !== null
  }

  private send<K extends ServerWsMessageType>(
    ws: WebSocket,
    type: K,
    payload: ServerPayload<K>,
    refId?: string,
  ): void {
    const message = {
      v: 1,
      id: refId ? `s_${refId}` : newId('s'),
      ts: Date.now(),
      type,
      payload,
    } as unknown as ServerWsMessage
    try {
      ws.send(JSON.stringify(message))
    } catch {
      // Koneksi kemungkinan sudah tertutup.
    }
  }

  private broadcast<K extends ServerWsMessageType>(
    type: K,
    payload: ServerPayload<K>,
    exceptKey?: string,
  ): void {
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as WsAttachment | null
      if (exceptKey && att?.key === exceptKey) continue
      this.send(ws, type, payload)
    }
  }

  private sendError(ws: WebSocket, code: ApiErrorCode, message: string, ref?: string): void {
    this.send(ws, 'error', { code, message, ...(ref ? { ref } : {}) })
  }

  private readonly rateWindows = new Map<WebSocket, RateWindow>()
  private readonly seenMessages = new Map<WebSocket, Map<string, number>>()
  private readonly lastEmoteAt = new Map<string, number>()

  private getSeenIds(ws: WebSocket): Map<string, number> {
    let map = this.seenMessages.get(ws)
    if (!map) {
      map = new Map()
      this.seenMessages.set(ws, map)
    }
    return map
  }

  private rememberSeenId(seen: Map<string, number>, id: string): void {
    const now = Date.now()
    seen.set(id, now)
    if (seen.size > 64) {
      for (const [key, at] of seen) {
        if (seen.size <= 48) break
        if (now - at > 15_000 || seen.size > 48) seen.delete(key)
      }
    }
  }

  private allowMessage(ws: WebSocket): boolean {
    const now = Date.now()
    const current = this.rateWindows.get(ws)
    if (!current || now - current.windowStart >= 1000) {
      this.rateWindows.set(ws, { windowStart: now, count: 1 })
      return true
    }
    current.count += 1
    return current.count <= LIMITS.WS_MAX_MSG_PER_SEC
  }
}
