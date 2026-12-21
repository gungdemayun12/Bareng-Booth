import { nanoid } from 'nanoid'
import { LIMITS } from '@barengbooth/shared'

/** Panjang ID acak sesuai PRD §7.1 (nanoid 21 karakter). */
export const NANOID_LENGTH = 21

/** ID acak dengan prefix tipe, mis. `usr_<21 karakter nanoid>`. */
export function newId(prefix: string): string {
  return `${prefix}_${nanoid(NANOID_LENGTH)}`
}

/** Slug publik 21 karakter untuk share page galeri (`gallery.share_slug`) dan token undangan. */
export function newShareSlug(): string {
  return nanoid(NANOID_LENGTH)
}

/** Pilih karakter acak dari alfabet dengan rejection sampling (tanpa bias modulo). */
export function randomString(length: number, alphabet: string = LIMITS.ROOM_CODE_ALPHABET): string {
  if (alphabet.length === 0) throw new Error('Alfabet tidak boleh kosong.')
  const limit = 256 - (256 % alphabet.length)
  let result = ''
  const buffer = new Uint8Array(length * 2)
  while (result.length < length) {
    crypto.getRandomValues(buffer)
    for (const byte of buffer) {
      if (byte < limit) {
        result += alphabet[byte % alphabet.length]
        if (result.length === length) break
      }
    }
  }
  return result
}

/** Kode room 6 karakter, alfabet tanpa karakter ambigu (0/O, 1/I/L). */
export function generateRoomCode(): string {
  return randomString(LIMITS.ROOM_CODE_LENGTH, LIMITS.ROOM_CODE_ALPHABET)
}

/** Kode teman 8 karakter (format nanti: NAMA + 4 karakter acak di Fase 2). */
export function generateFriendCode(): string {
  return randomString(8, LIMITS.ROOM_CODE_ALPHABET)
}

/** Normalisasi kode room dari input pengguna. */
export function normalizeRoomCode(input: string): string {
  return input.trim().toUpperCase()
}
