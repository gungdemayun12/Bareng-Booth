import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

/**
 * Skema D1 BarengBooth (Drizzle SQLite).
 * - Waktu disimpan sebagai epoch milidetik (integer).
 * - Tabel users/sessions/accounts/verifications kompatibel dengan Better Auth
 *   (nama properti camelCase mengikuti model Better Auth).
 */

// ---------------------------------------------------------------------------
// Auth (Better Auth)
// ---------------------------------------------------------------------------

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
  image: text('image'),
  username: text('username').unique(),
  friendCode: text('friend_code').notNull().unique(),
  role: text('role', { enum: ['user', 'admin'] })
    .notNull()
    .default('user'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
})

export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(),
  expiresAt: integer('expires_at').notNull(),
  token: text('token').notNull().unique(),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
})

export const accounts = sqliteTable('accounts', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: integer('access_token_expires_at'),
  refreshTokenExpiresAt: integer('refresh_token_expires_at'),
  scope: text('scope'),
  password: text('password'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
})

export const verifications = sqliteTable('verifications', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: integer('expires_at').notNull(),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
})

// ---------------------------------------------------------------------------
// Sosial
// ---------------------------------------------------------------------------

export const friends = sqliteTable(
  'friends',
  {
    id: text('id').primaryKey(),
    requesterId: text('requester_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    addresseeId: text('addressee_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    status: text('status', { enum: ['pending', 'accepted', 'declined', 'blocked'] })
      .notNull()
      .default('pending'),
    createdAt: integer('created_at').notNull(),
    respondedAt: integer('responded_at'),
  },
  (t) => [
    uniqueIndex('friends_pair_uq').on(t.requesterId, t.addresseeId),
    index('friends_addressee_idx').on(t.addresseeId, t.status),
    index('friends_requester_idx').on(t.requesterId, t.status),
  ],
)

// ---------------------------------------------------------------------------
// Room & sesi foto
// ---------------------------------------------------------------------------

export const rooms = sqliteTable(
  'rooms',
  {
    id: text('id').primaryKey(),
    code: text('code').notNull().unique(),
    name: text('name'),
    hostUserId: text('host_user_id').references(() => users.id, { onDelete: 'set null' }),
    hostGuestId: text('host_guest_id'),
    maxParticipants: integer('max_participants').notNull().default(2),
    status: text('status', { enum: ['waiting', 'active', 'ended', 'expired'] })
      .notNull()
      .default('waiting'),
    createdAt: integer('created_at').notNull(),
    startedAt: integer('started_at'),
    endedAt: integer('ended_at'),
    expiresAt: integer('expires_at').notNull(),
    lastActivityAt: integer('last_activity_at').notNull(),
  },
  (t) => [
    index('rooms_host_user_idx').on(t.hostUserId),
    index('rooms_status_expires_idx').on(t.status, t.expiresAt),
  ],
)

export const roomParticipants = sqliteTable(
  'room_participants',
  {
    id: text('id').primaryKey(),
    roomId: text('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    guestId: text('guest_id'),
    participantKey: text('participant_key').notNull(),
    displayName: text('display_name').notNull(),
    role: text('role', { enum: ['host', 'member'] })
      .notNull()
      .default('member'),
    joinedAt: integer('joined_at').notNull(),
    leftAt: integer('left_at'),
    lastSeenAt: integer('last_seen_at'),
  },
  (t) => [
    uniqueIndex('room_participants_room_key_uq').on(t.roomId, t.participantKey),
    index('room_participants_room_idx').on(t.roomId),
  ],
)

export const photoSessions = sqliteTable(
  'photo_sessions',
  {
    id: text('id').primaryKey(),
    roomId: text('room_id').references(() => rooms.id, { onDelete: 'cascade' }),
    mode: text('mode', { enum: ['solo', 'room'] })
      .notNull()
      .default('room'),
    hostUserId: text('host_user_id').references(() => users.id, { onDelete: 'set null' }),
    hostGuestId: text('host_guest_id'),
    layoutId: text('layout_id').notNull(),
    compositionMode: text('composition_mode', { enum: ['split', 'individual'] })
      .notNull()
      .default('split'),
    backgroundId: text('background_id'),
    templateId: text('template_id'),
    borderId: text('border_id'),
    shotsCount: integer('shots_count').notNull(),
    countdownSeconds: integer('countdown_seconds').notNull().default(3),
    intervalSeconds: integer('interval_seconds').notNull().default(3),
    configJson: text('config_json').notNull(),
    status: text('status', { enum: ['capturing', 'completed', 'abandoned'] })
      .notNull()
      .default('capturing'),
    startedAt: integer('started_at').notNull(),
    completedAt: integer('completed_at'),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [
    index('photo_sessions_room_idx').on(t.roomId),
    index('photo_sessions_status_created_idx').on(t.status, t.createdAt),
  ],
)

export const sessionPhotos = sqliteTable(
  'session_photos',
  {
    id: text('id').primaryKey(),
    sessionId: text('session_id')
      .notNull()
      .references(() => photoSessions.id, { onDelete: 'cascade' }),
    shotIndex: integer('shot_index').notNull(),
    participantKey: text('participant_key').notNull(),
    participantId: text('participant_id').references(() => roomParticipants.id, {
      onDelete: 'set null',
    }),
    r2Key: text('r2_key').notNull(),
    mime: text('mime').notNull(),
    width: integer('width'),
    height: integer('height'),
    sizeBytes: integer('size_bytes').notNull(),
    createdAt: integer('created_at').notNull(),
    expiresAt: integer('expires_at').notNull(),
  },
  (t) => [
    uniqueIndex('session_photos_slot_uq').on(t.sessionId, t.shotIndex, t.participantKey),
    index('session_photos_session_idx').on(t.sessionId),
    index('session_photos_expires_idx').on(t.expiresAt),
  ],
)

// Penyimpanan foto cadangan di D1 saat bucket R2 belum tersedia; potongan base64 per 256 KiB.
export const photoBlobs = sqliteTable(
  'photo_blobs',
  {
    photoKey: text('photo_key').notNull(),
    chunkIndex: integer('chunk_index').notNull(),
    data: text('data').notNull(),
    contentType: text('content_type'),
    etag: text('etag'),
    totalSize: integer('total_size'),
  },
  (t) => [primaryKey({ columns: [t.photoKey, t.chunkIndex] })],
)

// ---------------------------------------------------------------------------
// Galeri & katalog
// ---------------------------------------------------------------------------

export const gallery = sqliteTable(
  'gallery',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').references(() => users.id, { onDelete: 'cascade' }),
    guestId: text('guest_id'),
    sessionId: text('session_id').references(() => photoSessions.id, { onDelete: 'set null' }),
    roomId: text('room_id').references(() => rooms.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    outputType: text('output_type', { enum: ['raw', 'plain', 'framed', 'zip'] }).notNull(),
    layoutId: text('layout_id'),
    templateId: text('template_id'),
    borderId: text('border_id'),
    r2Key: text('r2_key').notNull(),
    thumbnailKey: text('thumbnail_key'),
    mime: text('mime').notNull(),
    width: integer('width'),
    height: integer('height'),
    sizeBytes: integer('size_bytes').notNull(),
    visibility: text('visibility', { enum: ['private', 'unlisted'] })
      .notNull()
      .default('private'),
    shareSlug: text('share_slug').unique(),
    createdAt: integer('created_at').notNull(),
    expiresAt: integer('expires_at').notNull(),
    deletedAt: integer('deleted_at'),
  },
  (t) => [
    index('gallery_user_created_idx').on(t.userId, t.createdAt),
    index('gallery_expires_idx').on(t.expiresAt),
  ],
)

export const templates = sqliteTable('templates', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description'),
  category: text('category').notNull().default('klasik'),
  supportedLayouts: text('supported_layouts').notNull(),
  specKey: text('spec_key').notNull(),
  previewKey: text('preview_key').notNull(),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
})

export const borders = sqliteTable('borders', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull().default('klasik'),
  style: text('style').notNull(),
  configJson: text('config_json').notNull(),
  previewKey: text('preview_key'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
})

export const backgrounds = sqliteTable('backgrounds', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull().default('netral'),
  type: text('type', { enum: ['solid', 'gradient', 'image'] }).notNull(),
  value: text('value'),
  r2Key: text('r2_key'),
  previewKey: text('preview_key'),
  ownerUserId: text('owner_user_id').references(() => users.id, { onDelete: 'cascade' }),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: integer('created_at').notNull(),
})

export const stickers = sqliteTable('stickers', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull().default('fun'),
  r2Key: text('r2_key').notNull(),
  width: integer('width').notNull(),
  height: integer('height').notNull(),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
})

export const roomInvites = sqliteTable(
  'room_invites',
  {
    id: text('id').primaryKey(),
    roomId: text('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    inviterUserId: text('inviter_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    inviteeUserId: text('invitee_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    token: text('token').notNull().unique(),
    status: text('status', { enum: ['pending', 'accepted', 'declined', 'expired'] })
      .notNull()
      .default('pending'),
    createdAt: integer('created_at').notNull(),
    expiresAt: integer('expires_at').notNull(),
  },
  (t) => [index('room_invites_invitee_idx').on(t.inviteeUserId, t.status)],
)

export type UserRow = typeof users.$inferSelect
export type RoomRow = typeof rooms.$inferSelect
export type RoomParticipantRow = typeof roomParticipants.$inferSelect
export type GalleryRow = typeof gallery.$inferSelect
