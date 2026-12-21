import { z } from 'zod'
import { LIMITS } from '../config/limits'
import { LAYOUT_IDS } from '../config/layouts'
import type { RoomConfig, RoomStatus } from './room'

/** Skema & tipe DTO REST API BarengBooth. */

export const DisplayNameSchema = z
  .string()
  .trim()
  .min(1, 'Nama panggilan wajib diisi.')
  .max(LIMITS.DISPLAY_NAME_MAX, `Nama panggilan maksimal ${LIMITS.DISPLAY_NAME_MAX} karakter.`)

export const RoomNameSchema = z
  .string()
  .trim()
  .min(1, 'Nama room tidak boleh kosong.')
  .max(LIMITS.ROOM_NAME_MAX, `Nama room maksimal ${LIMITS.ROOM_NAME_MAX} karakter.`)

export const RoomCodeSchema = z
  .string()
  .trim()
  .transform((value) => value.toUpperCase())
  .pipe(
    z
      .string()
      .regex(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/, 'Kode room harus 6 karakter huruf/angka.'),
  )

export const CreateRoomInputSchema = z
  .object({
    displayName: DisplayNameSchema,
    roomName: RoomNameSchema.optional(),
  })
  .strict()

export const JoinRoomInputSchema = z
  .object({
    displayName: DisplayNameSchema,
  })
  .strict()

export const CreateGalleryInputMetaSchema = z
  .object({
    title: z.string().trim().min(1).max(80),
    outputType: z.enum(['raw', 'plain', 'framed', 'zip']),
    layoutId: z.enum(LAYOUT_IDS),
    templateId: z.string().trim().max(80).nullable().optional(),
    borderId: z.string().trim().max(80).nullable().optional(),
    sessionId: z.string().trim().max(80).nullable().optional(),
  })
  .strict()

export type CreateRoomInput = z.infer<typeof CreateRoomInputSchema>
export type JoinRoomInput = z.infer<typeof JoinRoomInputSchema>

export interface RoomPublic {
  id: string
  code: string
  name: string | null
  status: RoomStatus
  maxParticipants: number
  expiresAt: number
}

export interface RoomSelf {
  participantId: string
  participantKey: string
  role: 'host' | 'member'
  displayName: string
}

export interface RoomEnterResponse {
  room: RoomPublic
  self: RoomSelf
  participantToken: string
  shareUrl: string
}

export interface RoomPreviewResponse {
  code: string
  name: string | null
  status: RoomStatus
  maxParticipants: number
  joinedCount: number
  seatsLeft: number
}

export interface HealthResponse {
  status: 'ok' | 'error'
  name: string
  version: string
  env: string
  time: number
  services: {
    d1: 'ok' | 'error'
    r2Public: boolean
    r2Private: boolean
  }
}

export const SessionPhotoDtoSchema = z
  .object({
    photoId: z.string(),
    participantKey: z.string(),
    shotIndex: z.number().int().min(0).max(5),
    r2Key: z.string(),
  })
  .strict()

export type SessionPhotoDto = z.infer<typeof SessionPhotoDtoSchema>

export interface UploadShotResponse {
  sessionId: string
  shotIndex: number
  participantKey: string
  photoId: string
  r2Key: string
}

export interface SessionDetailResponse {
  sessionId: string
  roomId: string
  status: 'capturing' | 'completed' | 'abandoned'
  layoutId: string
  compositionMode: 'split' | 'individual'
  shotsCount: number
  config: RoomConfig
  photos: SessionPhotoDto[]
  startedAt: number
  completedAt: number | null
}
