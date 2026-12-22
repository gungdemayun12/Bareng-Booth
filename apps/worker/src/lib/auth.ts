import type { Context } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import { eq, and, gt } from 'drizzle-orm'
import type { Env } from '../env'
import { createDb, schema } from '../db/client'
import type { UserRow } from '../db/schema'
import { newId } from './ids'

export const SESSION_COOKIE_NAME = 'bb_session'
export const OAUTH_STATE_COOKIE_NAME = 'bb_oauth_state'
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000
const DEV_AUTH_SECRET = 'dev-only-insecure-auth-secret-change-me'

export function resolveAuthSecret(env: Env): string {
  const candidate = env.BETTER_AUTH_SECRET || env.PARTICIPANT_TOKEN_SECRET
  if (candidate && candidate.length >= 16) return candidate
  if (env.APP_ENV !== 'production') return DEV_AUTH_SECRET
  throw new Error('Secret sesi auth belum diset (BETTER_AUTH_SECRET atau PARTICIPANT_TOKEN_SECRET).')
}

async function hmacSha256Hex(secret: string, data: string): Promise<string> {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(data))
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function signTokenValue(secret: string, value: string): Promise<string> {
  const sig = await hmacSha256Hex(secret, value)
  return `${value}.${sig}`
}

export async function verifySignedValue(secret: string, signed: string): Promise<string | null> {
  const dot = signed.lastIndexOf('.')
  if (dot <= 0) return null
  const value = signed.slice(0, dot)
  const expected = await hmacSha256Hex(secret, value)
  const actual = signed.slice(dot + 1)
  if (expected.length !== actual.length) return null
  let diff = 0
  for (let i = 0; i < expected.length; i += 1) {
    diff |= expected.charCodeAt(i) ^ actual.charCodeAt(i)
  }
  return diff === 0 ? value : null
}

export function isSecureRequest(c: Context<{ Bindings: Env }>): boolean {
  const url = new URL(c.req.url)
  return url.protocol === 'https:' || c.env.APP_ENV === 'production'
}

export async function createUserSession(
  c: Context<{ Bindings: Env }>,
  userId: string,
): Promise<string> {
  const now = Date.now()
  const expiresAt = now + SESSION_TTL_MS
  const token = `${crypto.randomUUID()}-${crypto.randomUUID()}`
  const db = createDb(c.env.DB)
  await db.insert(schema.sessions).values({
    id: newId('ses'),
    token,
    userId,
    expiresAt,
    createdAt: now,
    updatedAt: now,
    ipAddress: c.req.header('cf-connecting-ip') ?? null,
    userAgent: c.req.header('user-agent')?.slice(0, 250) ?? null,
  })
  const secret = resolveAuthSecret(c.env)
  const signed = await signTokenValue(secret, token)
  setCookie(c, SESSION_COOKIE_NAME, signed, {
    httpOnly: true,
    secure: isSecureRequest(c),
    sameSite: 'Lax',
    path: '/',
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  })
  return token
}

export async function getAuthenticatedUser(
  c: Context<{ Bindings: Env }>,
): Promise<UserRow | null> {
  const signed = getCookie(c, SESSION_COOKIE_NAME)
  if (!signed) return null
  let secret: string
  try {
    secret = resolveAuthSecret(c.env)
  } catch {
    return null
  }
  const token = await verifySignedValue(secret, signed)
  if (!token) return null

  const db = createDb(c.env.DB)
  const now = Date.now()
  const rows = await db
    .select({ user: schema.users })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id))
    .where(and(eq(schema.sessions.token, token), gt(schema.sessions.expiresAt, now)))
    .limit(1)

  return rows[0]?.user ?? null
}

export async function clearUserSession(c: Context<{ Bindings: Env }>): Promise<void> {
  const signed = getCookie(c, SESSION_COOKIE_NAME)
  if (signed) {
    try {
      const secret = resolveAuthSecret(c.env)
      const token = await verifySignedValue(secret, signed)
      if (token) {
        const db = createDb(c.env.DB)
        await db.delete(schema.sessions).where(eq(schema.sessions.token, token))
      }
    } catch {
      // abaikan
    }
  }
  deleteCookie(c, SESSION_COOKIE_NAME, { path: '/' })
}

export function generateFriendCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = new Uint8Array(8)
  crypto.getRandomValues(bytes)
  let code = ''
  for (const byte of bytes) {
    code += alphabet[byte % alphabet.length]
  }
  return code
}
