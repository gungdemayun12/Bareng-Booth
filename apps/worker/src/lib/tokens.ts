import { SignJWT, jwtVerify } from 'jose'
import type { ParticipantRole } from '@barengbooth/shared'

export interface ParticipantTokenPayload {
  /** participant id (`par_...`) */
  sub: string
  roomId: string
  roomCode: string
  /** participant key stabil: `guest:<uuid>` atau `user:<id>` (disimpan di klaim `key`) */
  key: string
  role: ParticipantRole
  displayName: string
  kind: 'guest' | 'user'
}

export const PARTICIPANT_TOKEN_TTL_SECONDS = 6 * 60 * 60

const encoder = new TextEncoder()
const DEV_FALLBACK_SECRET = 'dev-only-insecure-participant-secret-change-me'

export function resolveParticipantSecret(
  secret: string | undefined,
  appEnv: string | undefined,
): string {
  if (secret && secret.length >= 16) return secret
  if (appEnv !== 'production') return DEV_FALLBACK_SECRET
  throw new Error('PARTICIPANT_TOKEN_SECRET belum diset (minimal 16 karakter).')
}

function keyOf(secret: string): Uint8Array {
  return encoder.encode(secret)
}

export async function signParticipantToken(
  payload: ParticipantTokenPayload,
  secret: string,
  ttlSeconds: number = PARTICIPANT_TOKEN_TTL_SECONDS,
): Promise<string> {
  const now = Math.floor(Date.now() / 1000)
  return new SignJWT({
    roomId: payload.roomId,
    roomCode: payload.roomCode,
    key: payload.key,
    role: payload.role,
    displayName: payload.displayName,
    kind: payload.kind,
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(payload.sub)
    .setIssuedAt(now)
    .setExpirationTime(now + ttlSeconds)
    .sign(keyOf(secret))
}

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0

export async function verifyParticipantToken(
  token: string,
  secret: string,
): Promise<ParticipantTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, keyOf(secret), { algorithms: ['HS256'] })
    if (
      !isNonEmptyString(payload.sub) ||
      !isNonEmptyString(payload.roomId) ||
      !isNonEmptyString(payload.roomCode) ||
      !isNonEmptyString(payload.key) ||
      !isNonEmptyString(payload.displayName) ||
      (payload.role !== 'host' && payload.role !== 'member') ||
      (payload.kind !== 'guest' && payload.kind !== 'user')
    ) {
      return null
    }
    return {
      sub: payload.sub,
      roomId: payload.roomId,
      roomCode: payload.roomCode,
      key: payload.key,
      role: payload.role,
      displayName: payload.displayName,
      kind: payload.kind,
    }
  } catch {
    return null
  }
}
