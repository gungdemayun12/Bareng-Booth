import { z } from 'zod'
import { LIMITS } from '../config/limits'
import { LAYOUT_IDS, getLayoutById } from '../config/layouts'

export const ROOM_STATUSES = ['waiting', 'active', 'ended', 'expired'] as const
export type RoomStatus = (typeof ROOM_STATUSES)[number]

export const PARTICIPANT_ROLES = ['host', 'member'] as const
export type ParticipantRole = (typeof PARTICIPANT_ROLES)[number]

export const COMPOSITION_MODES = ['split', 'individual'] as const
export type CompositionMode = (typeof COMPOSITION_MODES)[number]

export const FILTER_IDS = [
  'original',
  'warm',
  'cool',
  'bw',
  'vintage',
  'soft',
  'vivid',
  'golden',
  'blush',
  'forest',
  'ocean',
  'noir',
  'retro',
  'dreamy',
  'pop',
  'pastel',
] as const
export type FilterId = (typeof FILTER_IDS)[number]

export const DEFAULT_BACKGROUND_ID = 'original'

export const EVENT_KINDS = ['none', 'wedding', 'birthday', 'party', 'graduation', 'anniversary'] as const
export type EventKind = (typeof EVENT_KINDS)[number]

/** Field dasar konfigurasi sesi (tanpa aturan silang dan tanpa default). */
const roomConfigFields = {
  layoutId: z.enum(LAYOUT_IDS),
  compositionMode: z.enum(COMPOSITION_MODES),
  backgroundId: z.string().trim().min(1).max(80),
  templateId: z.string().trim().min(1).max(80).nullable(),
  borderId: z.string().trim().min(1).max(80).nullable(),
  shotsCount: z.number().int().min(LIMITS.SHOTS_MIN).max(LIMITS.SHOTS_MAX),
  countdownSeconds: z.number().int().min(LIMITS.COUNTDOWN_MIN).max(LIMITS.COUNTDOWN_MAX),
  intervalSeconds: z.number().int().min(LIMITS.INTERVAL_MIN).max(LIMITS.INTERVAL_MAX),
  filterId: z.enum(FILTER_IDS),
  mirror: z.boolean(),
  rtcEnabled: z.boolean(),
  // Kecerahan kamera (persen). Default 100 agar konfigurasi lama tetap valid.
  brightness: z.number().int().min(50).max(150),
  // Efek kilat layar saat rana ditekan.
  flash: z.boolean(),
  // Mode event (opsional, agar konfigurasi room lama tetap valid).
  eventKind: z.enum(EVENT_KINDS).optional(),
  eventTitle: z.string().trim().max(60).optional(),
  eventDate: z.string().trim().max(20).optional(),
}

export const RoomConfigObjectSchema = z
  .object({
    ...roomConfigFields,
    brightness: roomConfigFields.brightness.default(100),
    flash: roomConfigFields.flash.default(true),
  })
  .strict()

/** Konfigurasi lengkap & valid (jumlah shot harus sama dengan jumlah sel layout). */
export const RoomConfigSchema = RoomConfigObjectSchema.superRefine((config, ctx) => {
  const layout = getLayoutById(config.layoutId)
  if (config.shotsCount !== layout.cells) {
    ctx.addIssue({
      code: 'custom',
      path: ['shotsCount'],
      message: `Layout "${layout.name}" membutuhkan ${layout.cells} shot.`,
    })
  }
})

/** Patch konfigurasi dari host (parsial). Server menggabungkan lalu memvalidasi ulang. */
export const RoomConfigUpdateSchema = z.object(roomConfigFields).partial().strict()

export type RoomConfig = z.infer<typeof RoomConfigObjectSchema>
export type RoomConfigUpdate = z.infer<typeof RoomConfigUpdateSchema>

export const DEFAULT_ROOM_CONFIG: RoomConfig = {
  layoutId: 'strip-1x3',
  compositionMode: 'split',
  backgroundId: DEFAULT_BACKGROUND_ID,
  templateId: null,
  borderId: null,
  shotsCount: 3,
  countdownSeconds: 3,
  intervalSeconds: 3,
  filterId: 'original',
  mirror: true,
  rtcEnabled: true,
  brightness: 100,
  flash: true,
  eventKind: 'none',
}

/** Gabungkan patch ke config lama lalu validasi penuh. Melempar ZodError jika tidak valid. */
export function mergeRoomConfig(current: RoomConfig, patch: RoomConfigUpdate): RoomConfig {
  return RoomConfigSchema.parse({ ...current, ...patch })
}

/** Konfigurasi default yang disesuaikan dengan layout yang dipilih. */
export function defaultConfigForLayout(layoutId: RoomConfig['layoutId']): RoomConfig {
  return {
    ...DEFAULT_ROOM_CONFIG,
    layoutId,
    shotsCount: getLayoutById(layoutId).cells,
  }
}
