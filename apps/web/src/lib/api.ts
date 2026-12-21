import type {
  ApiErrorCode,
  ApiResponse,
  HealthResponse,
  JoinRoomInput,
  CreateRoomInput,
  RoomEnterResponse,
  RoomPreviewResponse,
  SessionDetailResponse,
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
