import type { Context } from 'hono'
import type { Env } from '../env'
import { AppError } from './errors'
import {
  resolveParticipantSecret,
  verifyParticipantToken,
  type ParticipantTokenPayload,
} from './tokens'

/** Ambil token peserta dari header Authorization atau query `?token=` (untuk `<img>`). */
export async function authenticateParticipant(
  c: Context,
  env: Env,
): Promise<ParticipantTokenPayload> {
  const header = c.req.header('authorization') ?? ''
  let token: string | null = null
  if (header.toLowerCase().startsWith('bearer ')) token = header.slice(7).trim()
  if (!token) token = c.req.query('token')?.trim() ?? null
  if (!token) throw new AppError('AUTH_REQUIRED', 'Token peserta diperlukan.')

  const secret = resolveParticipantSecret(env.PARTICIPANT_TOKEN_SECRET, env.APP_ENV)
  const identity = await verifyParticipantToken(token, secret)
  if (!identity) {
    throw new AppError('INVALID_TOKEN', 'Token peserta tidak valid atau kedaluwarsa.')
  }
  return identity
}
