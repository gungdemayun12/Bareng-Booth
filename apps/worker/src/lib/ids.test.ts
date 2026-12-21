import { describe, expect, it } from 'vitest'
import { LIMITS } from '@barengbooth/shared'
import {
  NANOID_LENGTH,
  generateRoomCode,
  newId,
  newShareSlug,
  normalizeRoomCode,
  randomString,
} from './ids'

describe('ids', () => {
  it('newId memberi prefix tipe dan 21 karakter nanoid yang berbeda', () => {
    const first = newId('par')
    const second = newId('par')
    expect(first).toMatch(new RegExp(`^par_[A-Za-z0-9_-]{${NANOID_LENGTH}}$`))
    expect(first).not.toBe(second)
  })

  it('newShareSlug menghasilkan 21 karakter URL-safe tanpa prefix', () => {
    const slug = newShareSlug()
    expect(slug).toMatch(new RegExp(`^[A-Za-z0-9_-]{${NANOID_LENGTH}}$`))
    expect(slug).not.toBe(newShareSlug())
  })

  it('generateRoomCode selalu 6 karakter dari alfabet room', () => {
    const pattern = new RegExp(`^[${LIMITS.ROOM_CODE_ALPHABET}]{${LIMITS.ROOM_CODE_LENGTH}}$`)
    for (let i = 0; i < 50; i += 1) {
      expect(generateRoomCode()).toMatch(pattern)
    }
  })

  it('randomString menghormati panjang dan alfabet kustom', () => {
    expect(randomString(12, 'AB')).toMatch(/^[AB]{12}$/)
    expect(randomString(0, 'AB')).toBe('')
  })

  it('normalizeRoomCode memangkas spasi dan membesarkan huruf', () => {
    expect(normalizeRoomCode('  ab2c3d ')).toBe('AB2C3D')
  })
})
