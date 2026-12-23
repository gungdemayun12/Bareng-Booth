import type {
  ApiErrorCode,
  ApiResponse,
  AdminCatalogItem,
  AdminCatalogListResponse,
  AdminCatalogUpsert,
  AdminMeResponse,
  CatalogKind,
  CreateInviteResponse,
  FriendsListResponse,
  HealthResponse,
  InviteDetailResponse,
  JoinRoomInput,
  CreateRoomInput,
  MeResponse,
  RoomEnterResponse,
  RoomPreviewResponse,
  SessionDetailResponse,
  ShareDetailResponse,
  UploadShotResponse,
} from '@barengbooth/shared'

/** Error dari API dengan kode & pesan siap tampil ke pengguna. */
export class ApiClientError extends Error {
  readonly code: ApiErrorCode
  readonly details?: unknown

  constructor(code: ApiErrorCode, message: string, details?: unknown) {
    super(message)
    this.name = 'ApiClientError'
    this.code = code
    this.details = details
  }
}

const NETWORK_ERROR_MESSAGE = 'Tidak bisa terhubung. Cek koneksi internetmu, ya.'

async function parseEnvelope<T>(response: Response): Promise<T> {
  let payload: ApiResponse<T> | null
  try {
    payload = (await response.json()) as ApiResponse<T>
  } catch {
    payload = null
  }

  if (!payload || typeof payload !== 'object' || !('success' in payload)) {
    throw new ApiClientError(
      'INTERNAL_ERROR',
      `Respons yang tidak dikenali (HTTP ${response.status}).`,
    )
  }

  if (!payload.success) {
    throw new ApiClientError(payload.error.code, payload.error.message, payload.error.details)
  }

  return payload.data
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      ...init,
      headers: {
        accept: 'application/json',
        ...(init.body && !(init.body instanceof Blob)
          ? { 'content-type': 'application/json' }
          : {}),
        ...(init.headers as Record<string, string> | undefined),
      },
    })
  } catch {
    throw new ApiClientError('SERVICE_UNAVAILABLE', NETWORK_ERROR_MESSAGE)
  }
  return parseEnvelope<T>(response)
}

function dataUrlToBlob(dataUrl: string): Blob {
  const commaIndex = dataUrl.indexOf(',')
  if (commaIndex < 0) return new Blob([], { type: 'image/jpeg' })
  const header = dataUrl.slice(0, commaIndex)
  const body = dataUrl.slice(commaIndex + 1)
  const mime = /data:([^;]+)/.exec(header)?.[1] ?? 'image/jpeg'
  const binary = atob(body)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return new Blob([bytes as BlobPart], { type: mime })
}

export function getHealth(): Promise<HealthResponse> {
  return request<HealthResponse>('/api/health')
}

export function createRoom(input: CreateRoomInput): Promise<RoomEnterResponse> {
  return request<RoomEnterResponse>('/api/rooms', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function previewRoom(code: string): Promise<RoomPreviewResponse> {
  return request<RoomPreviewResponse>(`/api/rooms/${encodeURIComponent(code)}`)
}

export function joinRoom(code: string, input: JoinRoomInput): Promise<RoomEnterResponse> {
  return request<RoomEnterResponse>(`/api/rooms/${encodeURIComponent(code)}/join`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** Unggah satu jepretan (JPEG data URL) ke sesi room. Server idempoten per peserta & indeks. */
export async function uploadShot(params: {
  sessionId: string
  shotIndex: number
  dataUrl: string
  token: string
}): Promise<UploadShotResponse> {
  const { sessionId, shotIndex, dataUrl, token } = params
  let response: Response
  try {
    response = await fetch(
      `/api/sessions/${encodeURIComponent(sessionId)}/shots/${encodeURIComponent(String(shotIndex))}`,
      {
        method: 'POST',
        headers: {
          accept: 'application/json',
          authorization: `Bearer ${token}`,
          'content-type': 'image/jpeg',
        },
        body: dataUrlToBlob(dataUrl),
      },
    )
  } catch {
    throw new ApiClientError('SERVICE_UNAVAILABLE', NETWORK_ERROR_MESSAGE)
  }
  return parseEnvelope<UploadShotResponse>(response)
}

export function getSession(sessionId: string, token: string): Promise<SessionDetailResponse> {
  return request<SessionDetailResponse>(`/api/sessions/${encodeURIComponent(sessionId)}`, {
    headers: { authorization: `Bearer ${token}` },
  })
}

/** Ambil file foto privat sebagai blob (butuh token peserta room). */
export async function fetchPhotoBlob(photoId: string, token: string): Promise<Blob> {
  let response: Response
  try {
    response = await fetch(`/api/files/photos/${encodeURIComponent(photoId)}`, {
      headers: { authorization: `Bearer ${token}` },
    })
  } catch {
    throw new ApiClientError('SERVICE_UNAVAILABLE', NETWORK_ERROR_MESSAGE)
  }
  if (!response.ok) {
    let payload: ApiResponse<unknown> | null
    try {
      payload = (await response.json()) as ApiResponse<unknown>
    } catch {
      payload = null
    }
    if (payload && !payload.success) {
      throw new ApiClientError(payload.error.code, payload.error.message, payload.error.details)
    }
    throw new ApiClientError('INTERNAL_ERROR', 'Foto tidak bisa diunduh.')
  }
  return response.blob()
}

// ---------------------------------------------------------------------------
// Akun (/api/me)
// ---------------------------------------------------------------------------

export function fetchMe(): Promise<MeResponse> {
  return request<MeResponse>('/api/me')
}

export function updateProfileName(name: string): Promise<{ id: string; name: string }> {
  return request<{ id: string; name: string }>('/api/me', {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  })
}

export function deleteMyAccount(): Promise<{ deleted: boolean }> {
  return request<{ deleted: boolean }>('/api/me', { method: 'DELETE' })
}

// ---------------------------------------------------------------------------
// Teman (/api/friends)
// ---------------------------------------------------------------------------

export function listFriends(): Promise<FriendsListResponse> {
  return request<FriendsListResponse>('/api/friends')
}

export function sendFriendRequest(code: string): Promise<{ status: string }> {
  return request<{ status: string }>('/api/friends/request', {
    method: 'POST',
    body: JSON.stringify({ code }),
  })
}

export function respondFriendRequest(
  id: string,
  action: 'accept' | 'decline',
): Promise<{ status: string }> {
  return request<{ status: string }>(
    `/api/friends/${encodeURIComponent(id)}/${action}`,
    { method: 'POST' },
  )
}

export function removeFriend(id: string): Promise<{ deleted: boolean }> {
  return request<{ deleted: boolean }>(`/api/friends/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

// ---------------------------------------------------------------------------
// Undangan room (/api/invites, /api/rooms/:code/invite)
// ---------------------------------------------------------------------------

export function getInvite(token: string): Promise<InviteDetailResponse> {
  return request<InviteDetailResponse>(`/api/invites/${encodeURIComponent(token)}`)
}

export function acceptInvite(token: string): Promise<{ accepted: boolean; code: string }> {
  return request<{ accepted: boolean; code: string }>(
    `/api/invites/${encodeURIComponent(token)}/accept`,
    { method: 'POST' },
  )
}

export function createRoomInvite(
  code: string,
  friendUserId: string,
): Promise<CreateInviteResponse> {
  return request<CreateInviteResponse>(`/api/rooms/${encodeURIComponent(code)}/invite`, {
    method: 'POST',
    body: JSON.stringify({ friendUserId }),
  })
}

/** Picu rana dari halaman remote shutter memakai token host. */
export function triggerRemoteShutter(
  code: string,
  token: string,
): Promise<{ triggered: boolean }> {
  return request<{ triggered: boolean }>(
    `/api/rooms/${encodeURIComponent(code)}/remote-shutter`,
    {
      method: 'POST',
      body: JSON.stringify({ token }),
    },
  )
}

// ---------------------------------------------------------------------------
// Halaman berbagi publik (/api/share/:slug)
// ---------------------------------------------------------------------------

export function getShareDetail(slug: string): Promise<ShareDetailResponse> {
  return request<ShareDetailResponse>(`/api/share/${encodeURIComponent(slug)}`)
}

// ---------------------------------------------------------------------------
// Admin katalog (/api/admin)
// ---------------------------------------------------------------------------

export function getAdminMe(): Promise<AdminMeResponse> {
  return request<AdminMeResponse>('/api/admin/me')
}

export function listAdminCatalog(kind: CatalogKind): Promise<AdminCatalogListResponse> {
  return request<AdminCatalogListResponse>(`/api/admin/catalog/${kind}`)
}

export function createAdminCatalogItem(
  kind: CatalogKind,
  input: AdminCatalogUpsert,
): Promise<{ id: string }> {
  return request<{ id: string }>(`/api/admin/catalog/${kind}`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function updateAdminCatalogItem(
  kind: CatalogKind,
  id: string,
  input: AdminCatalogUpsert,
): Promise<{ id: string }> {
  return request<{ id: string }>(`/api/admin/catalog/${kind}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export function deleteAdminCatalogItem(kind: CatalogKind, id: string): Promise<{ deleted: boolean }> {
  return request<{ deleted: boolean }>(`/api/admin/catalog/${kind}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export type { AdminCatalogItem }
