import { describe, expect, it } from 'vitest'
import { isValidRoomCode, normalizeRoomCodeInput, roomShareUrl } from './roomCode'

describe('normalizeRoomCodeInput', () => {
  it('mengubah ke huruf besar dan membuang karakter tidak sah', () => {
    expect(normalizeRoomCodeInput('ab-cd 12')).toBe('ABCD12')
  })

  it('memotong ke 6 karakter', () => {
    expect(normalizeRoomCodeInput('ABCDEFGH')).toBe('ABCDEF')
  })

  it('membuang karakter ambigu yang tidak ada di alfabet', () => {
    expect(normalizeRoomCodeInput('a0o1il')).toBe('A0O1IL')
  })
})

describe('isValidRoomCode', () => {
  it('menerima kode 6 karakter dari alfabet room', () => {
    expect(isValidRoomCode('AB2C3D')).toBe(true)
  })

  it('menolak kode dengan 0, O, 1, I, atau L', () => {
    expect(isValidRoomCode('ABCDE0')).toBe(false)
    expect(isValidRoomCode('ABCDEI')).toBe(false)
  })

  it('menolak kode terlalu pendek', () => {
    expect(isValidRoomCode('AB2C')).toBe(false)
  })
})

describe('roomShareUrl', () => {
  it('memakai URL fallback bila diberikan', () => {
    expect(roomShareUrl('AB2C3D', 'https://contoh.test/ruang/AB2C3D')).toBe(
      'https://contoh.test/ruang/AB2C3D',
    )
  })
})
