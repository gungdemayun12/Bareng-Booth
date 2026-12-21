import { describe, expect, it } from 'vitest'
import {
  resolveParticipantSecret,
  signParticipantToken,
  verifyParticipantToken,
  type ParticipantTokenPayload,
} from './tokens'

const SECRET = 'test-secret-yang-panjangnya-cukup-32'
const OTHER_SECRET = 'secret-lain-yang-juga-cukup-panjang-32'

const payload: ParticipantTokenPayload = {
  sub: 'par_abc123',
  roomId: 'rom_xyz789',
  roomCode: 'AB2C3D',
  key: 'guest:gst_123',
  role: 'host',
  displayName: 'Kirana',
  kind: 'guest',
}

describe('participant token', () => {
  it('menandatangani lalu memverifikasi kembali payload yang sama', async () => {
    const token = await signParticipantToken(payload, SECRET)
    expect(token.split('.')).toHaveLength(3)

    const verified = await verifyParticipantToken(token, SECRET)
    expect(verified).toEqual(payload)
  })

  it('menolak token yang diubah', async () => {
    const token = await signParticipantToken(payload, SECRET)
    const [header, , signature] = token.split('.')
    const forgedBody = btoa(JSON.stringify({ ...payload, role: 'host', sub: 'par_other' }))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '')
    const forged = `${header}.${forgedBody}.${signature}`

    expect(await verifyParticipantToken(forged, SECRET)).toBeNull()
  })

  it('menolak token dengan secret berbeda', async () => {
    const token = await signParticipantToken(payload, SECRET)
    expect(await verifyParticipantToken(token, OTHER_SECRET)).toBeNull()
  })

  it('menolak token kedaluwarsa', async () => {
    const token = await signParticipantToken(payload, SECRET, -10)
    expect(await verifyParticipantToken(token, SECRET)).toBeNull()
  })

  it('menolak input sampah', async () => {
    expect(await verifyParticipantToken('bukan-token', SECRET)).toBeNull()
    expect(await verifyParticipantToken('', SECRET)).toBeNull()
  })
})

describe('resolveParticipantSecret', () => {
  it('memakai secret yang diberikan bila cukup panjang', () => {
    expect(resolveParticipantSecret(SECRET, 'production')).toBe(SECRET)
  })

  it('memakai fallback dev di luar produksi', () => {
    const secret = resolveParticipantSecret(undefined, 'development')
    expect(secret.length).toBeGreaterThanOrEqual(16)
  })

  it('melempar error di produksi bila secret tidak diset', () => {
    expect(() => resolveParticipantSecret(undefined, 'production')).toThrow()
    expect(() => resolveParticipantSecret('pendek', 'production')).toThrow()
  })
})
