import type { RoomDO } from './durable/room'

/**
 * Binding Cloudflare untuk Worker BarengBooth.
 * Tipe global (D1Database, R2Bucket, Fetcher, ...) berasal dari @cloudflare/workers-types.
 */
export interface Env {
  // Bindings
  DB: D1Database
  BUCKET_PUBLIC?: R2Bucket
  BUCKET_PRIVATE?: R2Bucket
  ROOMS: DurableObjectNamespace<RoomDO>
  ASSETS: Fetcher

  // Vars (wrangler.jsonc)
  APP_ENV?: string
  APP_NAME?: string
  APP_URL?: string
  CDN_URL?: string
  /** Daftar email admin dipisah koma (opsional) untuk membuka panel /admin. */
  ADMIN_EMAILS?: string

  // Secrets
  PARTICIPANT_TOKEN_SECRET?: string
  BETTER_AUTH_SECRET?: string
  BETTER_AUTH_URL?: string
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
  TURN_KEY_ID?: string
  TURN_KEY_API_TOKEN?: string
  TURN_CREDENTIAL_TTL?: string
  TURNSTILE_SECRET_KEY?: string
}

export const WORKER_VERSION = '0.1.0'
