import { LIMITS, RoomCodeSchema } from '@barengbooth/shared'

/** Bersihkan input kode room: huruf besar, hanya A-Z0-9, maksimal 6 karakter. */
export function normalizeRoomCodeInput(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, LIMITS.ROOM_CODE_LENGTH)
}

/** Validasi kode room memakai skema yang sama dengan server. */
export function isValidRoomCode(raw: string): boolean {
  return RoomCodeSchema.safeParse(raw).success
}

/** Tautan berbagi room, selalu memakai origin yang sedang dibuka. */
export function roomShareUrl(code: string, fallback?: string): string {
  if (fallback) return fallback
  if (typeof window === 'undefined') return `/ruang/${code}`
  return `${window.location.origin}/ruang/${code}`
}

/** Tautan remote shutter untuk HP host (memuat token peserta host di query). */
export function remoteShutterUrl(code: string, token: string): string {
  const path = `/remote/${encodeURIComponent(code)}?t=${encodeURIComponent(token)}`
  if (typeof window === 'undefined') return path
  return `${window.location.origin}${path}`
}
