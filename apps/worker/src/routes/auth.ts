import { Hono } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import { eq, and } from 'drizzle-orm'
import type { Env } from '../env'
import { createDb, schema } from '../db/client'
import { ok, AppError } from '../lib/errors'
import { newId } from '../lib/ids'
import {
  OAUTH_STATE_COOKIE_NAME,
  clearUserSession,
  createUserSession,
  generateFriendCode,
  getAuthenticatedUser,
  isSecureRequest,
  resolveAuthSecret,
  signTokenValue,
  verifySignedValue,
} from '../lib/auth'

export const auth = new Hono<{ Bindings: Env }>()

function resolveOrigin(reqUrl: string, appUrl?: string): string {
  if (appUrl && appUrl.startsWith('http')) return appUrl.replace(/\/+$/, '')
  return new URL(reqUrl).origin
}

function safeRedirectPath(raw: string | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/app'
  return raw
}

/** GET /api/auth/me : ambil profil user yang sedang login, atau null. */
auth.get('/me', async (c) => {
  const user = await getAuthenticatedUser(c)
  if (!user) return ok(c, { user: null })
  return ok(c, {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      image: user.image,
      friendCode: user.friendCode,
      createdAt: user.createdAt,
    },
  })
})

/** POST /api/auth/logout : hapus sesi saat ini dan bersihkan cookie. */
auth.post('/logout', async (c) => {
  await clearUserSession(c)
  return ok(c, { loggedOut: true })
})

/** GET /api/auth/google : arahkan ke layar persetujuan Google OAuth 2.0. */
auth.get('/google', async (c) => {
  const clientId = c.env.GOOGLE_CLIENT_ID
  if (!clientId) {
    throw new AppError('INTERNAL_ERROR', 'GOOGLE_CLIENT_ID belum dipasang di server.')
  }
  const secret = resolveAuthSecret(c.env)
  const redirectPath = safeRedirectPath(c.req.query('redirect'))
  const nonce = crypto.randomUUID()
  const statePayload = `${nonce}|${redirectPath}`
  const signedState = await signTokenValue(secret, statePayload)

  setCookie(c, OAUTH_STATE_COOKIE_NAME, signedState, {
    httpOnly: true,
    secure: isSecureRequest(c),
    sameSite: 'Lax',
    path: '/',
    maxAge: 600,
  })

  const origin = resolveOrigin(c.req.url, c.env.APP_URL)
  const callbackUrl = `${origin}/api/auth/callback/google`
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: callbackUrl,
    response_type: 'code',
    scope: 'openid email profile',
    state: nonce,
    prompt: 'select_account',
  })

  return c.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`, 302)
})

interface GoogleTokenResponse {
  access_token?: string
  id_token?: string
  refresh_token?: string
  expires_in?: number
  scope?: string
  error?: string
}

interface GoogleUserInfo {
  sub: string
  email?: string
  email_verified?: boolean
  name?: string
  picture?: string
}

/** GET /api/auth/callback/google : tukar code menjadi token dan buat sesi D1. */
auth.get('/callback/google', async (c) => {
  const clientId = c.env.GOOGLE_CLIENT_ID
  const clientSecret = c.env.GOOGLE_CLIENT_SECRET
  if (!clientId || !clientSecret) {
    throw new AppError('INTERNAL_ERROR', 'Kredensial Google OAuth belum lengkap di server.')
  }

  const errorParam = c.req.query('error')
  if (errorParam) {
    return c.redirect('/app?auth_error=cancelled', 302)
  }

  const code = c.req.query('code')
  const state = c.req.query('state')
  const signedStateCookie = getCookie(c, OAUTH_STATE_COOKIE_NAME)
  deleteCookie(c, OAUTH_STATE_COOKIE_NAME, { path: '/' })

  if (!code || !state || !signedStateCookie) {
    return c.redirect('/app?auth_error=invalid_state', 302)
  }

  const secret = resolveAuthSecret(c.env)
  const verifiedPayload = await verifySignedValue(secret, signedStateCookie)
  if (!verifiedPayload) {
    return c.redirect('/app?auth_error=invalid_state', 302)
  }

  const sep = verifiedPayload.indexOf('|')
  const expectedNonce = sep >= 0 ? verifiedPayload.slice(0, sep) : verifiedPayload
  const redirectPath = safeRedirectPath(sep >= 0 ? verifiedPayload.slice(sep + 1) : '/app')

  if (expectedNonce !== state) {
    return c.redirect('/app?auth_error=invalid_state', 302)
  }

  const origin = resolveOrigin(c.req.url, c.env.APP_URL)
  const callbackUrl = `${origin}/api/auth/callback/google`

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: callbackUrl,
      grant_type: 'authorization_code',
    }),
  })
  if (!tokenRes.ok) {
    return c.redirect('/app?auth_error=token_exchange', 302)
  }

  const tokenData = (await tokenRes.json()) as GoogleTokenResponse
  if (!tokenData.access_token) {
    return c.redirect('/app?auth_error=token_exchange', 302)
  }

  const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { authorization: `Bearer ${tokenData.access_token}` },
  })
  if (!profileRes.ok) {
    return c.redirect('/app?auth_error=profile_fetch', 302)
  }

  const profile = (await profileRes.json()) as GoogleUserInfo
  if (!profile.sub || !profile.email) {
    return c.redirect('/app?auth_error=no_email', 302)
  }

  const db = createDb(c.env.DB)
  const now = Date.now()

  // Cari user berdasarkan email
  const existingUsers = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, profile.email))
    .limit(1)
  let userId = existingUsers[0]?.id

  if (!userId) {
    userId = newId('usr')
    await db.insert(schema.users).values({
      id: userId,
      name: profile.name?.trim() || profile.email.split('@')[0] || 'Pengguna',
      email: profile.email,
      emailVerified: Boolean(profile.email_verified),
      image: profile.picture ?? null,
      friendCode: generateFriendCode(),
      role: 'user',
      createdAt: now,
      updatedAt: now,
    })
  } else {
    await db
      .update(schema.users)
      .set({
        name: profile.name?.trim() || existingUsers[0]?.name || 'Pengguna',
        image: profile.picture ?? existingUsers[0]?.image ?? null,
        emailVerified: Boolean(profile.email_verified),
        updatedAt: now,
      })
      .where(eq(schema.users.id, userId))
  }

  // Upsert akun Google di tabel accounts
  const existingAccount = await db
    .select()
    .from(schema.accounts)
    .where(
      and(
        eq(schema.accounts.providerId, 'google'),
        eq(schema.accounts.accountId, profile.sub),
      ),
    )
    .limit(1)

  if (!existingAccount[0]) {
    await db.insert(schema.accounts).values({
      id: newId('acc'),
      accountId: profile.sub,
      providerId: 'google',
      userId,
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token ?? null,
      idToken: tokenData.id_token ?? null,
      accessTokenExpiresAt: tokenData.expires_in ? now + tokenData.expires_in * 1000 : null,
      scope: tokenData.scope ?? null,
      createdAt: now,
      updatedAt: now,
    })
  } else {
    await db
      .update(schema.accounts)
      .set({
        accessToken: tokenData.access_token,
        ...(tokenData.refresh_token ? { refreshToken: tokenData.refresh_token } : {}),
        idToken: tokenData.id_token ?? null,
        accessTokenExpiresAt: tokenData.expires_in ? now + tokenData.expires_in * 1000 : null,
        updatedAt: now,
      })
      .where(eq(schema.accounts.id, existingAccount[0].id))
  }

  await createUserSession(c, userId)
  return c.redirect(redirectPath, 302)
})
