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

// ---------------------------------------------------------------------------
// Halaman share publik (/g/:slug)
// ---------------------------------------------------------------------------

export interface ShareDetailResponse {
  slug: string
  title: string
  mime: string
  width: number | null
  height: number | null
  createdAt: number
  ownerName: string | null
  fileUrl: string
  downloadUrl: string
}

// ---------------------------------------------------------------------------
// Teman
// ---------------------------------------------------------------------------

export const FRIEND_STATUSES = ['pending', 'accepted', 'declined', 'blocked'] as const
export type FriendStatus = (typeof FRIEND_STATUSES)[number]

export const FriendCodeSchema = z
  .string()
  .trim()
  .transform((value) => value.toUpperCase())
  .pipe(z.string().regex(/^[A-Z0-9]{8}$/, 'Kode teman harus 8 karakter huruf/angka.'))

export const SendFriendRequestInputSchema = z.object({ code: FriendCodeSchema }).strict()
export type SendFriendRequestInput = z.infer<typeof SendFriendRequestInputSchema>

export interface FriendUserDto {
  id: string
  name: string
  image: string | null
  friendCode: string
}

export interface FriendEdgeDto {
  id: string
  status: FriendStatus
  createdAt: number
  user: FriendUserDto
}

export interface FriendsListResponse {
  friends: FriendEdgeDto[]
  incoming: FriendEdgeDto[]
  outgoing: FriendEdgeDto[]
}

// ---------------------------------------------------------------------------
// Undangan room
// ---------------------------------------------------------------------------

export const CreateInviteInputSchema = z.object({ friendUserId: z.string().trim().min(1).max(80) }).strict()
export type CreateInviteInput = z.infer<typeof CreateInviteInputSchema>

export interface InviteDetailResponse {
  token: string
  status: 'pending' | 'accepted' | 'declined' | 'expired'
  valid: boolean
  room: {
    code: string
    name: string | null
    status: RoomStatus
    seatsLeft: number
  } | null
  inviterName: string | null
}

export interface CreateInviteResponse {
  inviteId: string
  token: string
  inviteUrl: string
  inviteeName: string
}

// ---------------------------------------------------------------------------
// Akun & preferensi tampilan
// ---------------------------------------------------------------------------

export const UpdateProfileInputSchema = z
  .object({ name: DisplayNameSchema })
  .strict()
export type UpdateProfileInput = z.infer<typeof UpdateProfileInputSchema>

export const AppPreferencesSchema = z
  .object({
    theme: z.enum(['light', 'dark', 'system']),
    defaultLayoutId: z.enum(LAYOUT_IDS),
    defaultFilterId: z.string().trim().min(1).max(40),
    mirrorSelfie: z.boolean(),
    reducedMotion: z.boolean(),
  })
  .strict()
export type AppPreferences = z.infer<typeof AppPreferencesSchema>

export interface MeResponse {
  user: {
    id: string
    name: string
    email: string
    image: string | null
    friendCode: string
    role: 'user' | 'admin'
    createdAt: number
  } | null
}

// ---------------------------------------------------------------------------
// Admin katalog
// ---------------------------------------------------------------------------

export const CatalogKindSchema = z.enum(['templates', 'borders', 'backgrounds', 'stickers'])
export type CatalogKind = z.infer<typeof CatalogKindSchema>

export interface AdminCatalogItem {
  id: string
  slug: string
  name: string
  category: string
  isActive: boolean
  sortOrder: number
  detail: string | null
}

export interface AdminCatalogListResponse {
  kind: CatalogKind
  items: AdminCatalogItem[]
}

export const AdminCatalogUpsertSchema = z
  .object({
    slug: z.string().trim().min(1).max(60),
    name: z.string().trim().min(1).max(80),
    category: z.string().trim().min(1).max(40).default('klasik'),
    isActive: z.boolean().default(true),
    sortOrder: z.number().int().min(0).max(9999).default(0),
    detail: z.string().trim().max(400).nullable().optional(),
  })
  .strict()
export type AdminCatalogUpsert = z.infer<typeof AdminCatalogUpsertSchema>

export interface AdminMeResponse {
  isAdmin: boolean
  email: string | null
}
