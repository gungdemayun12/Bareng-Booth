import { z } from 'zod'
import {
  RoomConfigObjectSchema,
  RoomConfigUpdateSchema,
  ROOM_STATUSES,
  PARTICIPANT_ROLES,
} from './room'
import { ApiErrorCodeSchema } from './errors'

/**
 * Protokol WebSocket RoomDO (versi 1).
 * Semua pesan memakai envelope { v, id, ts?, type, payload }.
 * Pesan klien -> server divalidasi ketat di Durable Object.
 */

export const WS_PROTOCOL_VERSION = 1

const base = {
  v: z.literal(WS_PROTOCOL_VERSION),
  id: z.string().min(1).max(64),
  ts: z.number().int().optional(),
}

const empty = z.object({}).strict()

const clientMessage = <T extends string, P extends z.ZodType>(type: T, payload: P) =>
  z.object({ ...base, type: z.literal(type), payload }).strict()

const rtcCandidateSchema = z
  .object({
    candidate: z.string().max(4096),
    sdpMid: z.string().max(64).nullable().optional(),
    sdpMLineIndex: z.number().int().min(0).max(64).nullable().optional(),
    usernameFragment: z.string().max(256).nullable().optional(),
  })
  .strict()

export const ClientWsMessageSchema = z.discriminatedUnion('type', [
  clientMessage(
    'hello',
    z
      .object({
        participantToken: z.string().min(10).max(4096),
        displayName: z.string().trim().min(1).max(24).optional(),
      })
      .strict(),
  ),
  clientMessage('ping', z.object({ clientTime: z.number().int() }).strict()),
  clientMessage('ready.set', z.object({ ready: z.boolean() }).strict()),
  clientMessage('config.update', z.object({ config: RoomConfigUpdateSchema }).strict()),
  clientMessage('session.start', z.object({ force: z.boolean().optional() }).strict()),
  clientMessage('session.cancel', empty),
  clientMessage(
    'shot.uploaded',
    z
      .object({
        sessionId: z.string().min(1).max(80),
        shotIndex: z.number().int().min(0).max(5),
      })
      .strict(),
  ),
  clientMessage('session.retake', empty),
  clientMessage('room.end', empty),
  clientMessage('participant.kick', z.object({ key: z.string().min(1).max(120) }).strict()),
  clientMessage('host.transfer', z.object({ key: z.string().min(1).max(120) }).strict()),
  clientMessage(
    'rtc.offer',
    z.object({ to: z.string().min(1).max(120), sdp: z.string().min(1).max(16384) }).strict(),
  ),
  clientMessage(
    'rtc.answer',
    z.object({ to: z.string().min(1).max(120), sdp: z.string().min(1).max(16384) }).strict(),
  ),
  clientMessage(
    'rtc.ice',
    z.object({ to: z.string().min(1).max(120), candidate: rtcCandidateSchema }).strict(),
  ),
  clientMessage('rtc.state', z.object({ mic: z.boolean(), cam: z.boolean() }).strict()),
  clientMessage('emote', z.object({ emoji: z.string().min(1).max(8) }).strict()),
  clientMessage('leave', empty),
])

export type ClientWsMessage = z.infer<typeof ClientWsMessageSchema>
export type ClientWsMessageType = ClientWsMessage['type']

/** Ambil tipe payload untuk tipe pesan klien tertentu. */
export type ClientPayload<T extends ClientWsMessageType> = Extract<
  ClientWsMessage,
  { type: T }
>['payload']

// ---------------------------------------------------------------------------
// Server -> Klien
// ---------------------------------------------------------------------------

export const ParticipantSchema = z
  .object({
    key: z.string(),
    participantId: z.string(),
    displayName: z.string(),
    role: z.enum(PARTICIPANT_ROLES),
    ready: z.boolean(),
    online: z.boolean(),
    mic: z.boolean().default(true),
    cam: z.boolean().default(true),
  })
  .strict()

export type Participant = z.infer<typeof ParticipantSchema>

export const RoomSummarySchema = z
  .object({
    id: z.string(),
    code: z.string(),
    name: z.string().nullable(),
    status: z.enum(ROOM_STATUSES),
    hostKey: z.string().nullable(),
    maxParticipants: z.number().int(),
  })
  .strict()

export type RoomSummary = z.infer<typeof RoomSummarySchema>

export const ScheduledShotSchema = z
  .object({
    index: z.number().int().min(0),
    at: z.number().int(),
  })
  .strict()

export type ScheduledShot = z.infer<typeof ScheduledShotSchema>

export const ActiveSessionSchema = z
  .object({
    sessionId: z.string(),
    status: z.enum(['arming', 'capturing']),
    shots: z.array(ScheduledShotSchema),
    startedAt: z.number().int(),
  })
  .strict()

export type ActiveSession = z.infer<typeof ActiveSessionSchema>

const serverMessage = <T extends string, P extends z.ZodType>(type: T, payload: P) =>
  z.object({ ...base, type: z.literal(type), payload }).strict()

export const ServerWsMessageSchema = z.discriminatedUnion('type', [
  serverMessage(
    'room.state',
    z
      .object({
        room: RoomSummarySchema,
        self: ParticipantSchema,
        participants: z.array(ParticipantSchema),
        config: RoomConfigObjectSchema,
        session: ActiveSessionSchema.nullable(),
      })
      .strict(),
  ),
  serverMessage('participant.joined', z.object({ participant: ParticipantSchema }).strict()),
  serverMessage('participant.left', z.object({ key: z.string(), reason: z.string() }).strict()),
  serverMessage(
    'participant.updated',
    z.object({ key: z.string(), patch: ParticipantSchema.partial() }).strict(),
  ),
  serverMessage('host.changed', z.object({ hostKey: z.string() }).strict()),
  serverMessage(
    'config.updated',
    z
      .object({
        config: RoomConfigObjectSchema,
        updatedBy: z.string(),
      })
      .strict(),
  ),
  serverMessage(
    'session.scheduled',
    z
      .object({
        sessionId: z.string(),
        config: RoomConfigObjectSchema,
        shots: z.array(ScheduledShotSchema),
        serverTime: z.number().int(),
        uploadDeadlineMs: z.number().int(),
      })
      .strict(),
  ),
  serverMessage(
    'session.arming',
    z.object({ sessionId: z.string(), startsAt: z.number().int() }).strict(),
  ),
  serverMessage(
    'shot.status',
    z
      .object({
        sessionId: z.string(),
        shotIndex: z.number().int(),
        uploaded: z.array(z.string()),
        missing: z.array(z.string()),
      })
      .strict(),
  ),
  serverMessage(
    'session.capture_complete',
    z
      .object({
        sessionId: z.string(),
        photos: z.array(
          z
            .object({
              participantKey: z.string(),
              shotIndex: z.number().int(),
              photoId: z.string(),
              r2Key: z.string(),
            })
            .strict(),
        ),
      })
      .strict(),
  ),
  serverMessage('session.failed', z.object({ reason: z.string() }).strict()),
  serverMessage('room.ended', z.object({ reason: z.string() }).strict()),
  serverMessage('kicked', z.object({ reason: z.string() }).strict()),
  serverMessage('rtc.offer', z.object({ from: z.string(), sdp: z.string() }).strict()),
  serverMessage('rtc.answer', z.object({ from: z.string(), sdp: z.string() }).strict()),
  serverMessage(
    'rtc.ice',
    z
      .object({
        from: z.string(),
        candidate: z.record(z.string(), z.unknown()),
      })
      .strict(),
  ),
  serverMessage(
    'rtc.state',
    z.object({ from: z.string(), mic: z.boolean(), cam: z.boolean() }).strict(),
  ),
  serverMessage('emote', z.object({ from: z.string(), emoji: z.string() }).strict()),
  serverMessage('remote.shutter', z.object({ from: z.string().optional() }).strict()),
  serverMessage(
    'pong',
    z.object({ clientTime: z.number().int(), serverTime: z.number().int() }).strict(),
  ),
  serverMessage('ack', z.object({ ref: z.string() }).strict()),
  serverMessage(
    'error',
    z
      .object({
        ref: z.string().nullable().optional(),
        code: ApiErrorCodeSchema,
        message: z.string(),
      })
      .strict(),
  ),
])

export type ServerWsMessage = z.infer<typeof ServerWsMessageSchema>
export type ServerWsMessageType = ServerWsMessage['type']
export type ServerPayload<T extends ServerWsMessageType> = Extract<
  ServerWsMessage,
  { type: T }
>['payload']

export function parseClientWsMessage(input: unknown): ClientWsMessage | null {
  const result = ClientWsMessageSchema.safeParse(input)
  return result.success ? result.data : null
}

export function isServerWsMessage(input: unknown): input is ServerWsMessage {
  return ServerWsMessageSchema.safeParse(input).success
}
