export interface AuthUser {
  id: string
  name: string
  email: string
  image: string | null
  friendCode: string
  createdAt: number
}

export interface GalleryItem {
  id: string
  title: string
  outputType: 'raw' | 'plain' | 'framed' | 'zip'
  layoutId: string | null
  templateId: string | null
  borderId: string | null
  mime: string
  width: number | null
  height: number | null
  sizeBytes: number
  visibility: 'private' | 'unlisted'
  shareSlug: string | null
  createdAt: number
  expiresAt: number
  fileUrl: string
}

export interface RoomHistoryItem {
  roomId: string
  code: string
  name: string | null
  status: 'waiting' | 'active' | 'ended' | 'expired'
  createdAt: number
  role: 'host' | 'member'
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  try {
    const res = await fetch('/api/auth/me', { credentials: 'include' })
    if (!res.ok) return null
    const json = (await res.json()) as { ok?: boolean; data?: { user: AuthUser | null } }
    return json.data?.user ?? null
  } catch {
    return null
  }
}

export async function logoutUser(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => undefined)
}

export async function fetchGallery(): Promise<{
  items: GalleryItem[]
  rooms: RoomHistoryItem[]
}> {
  const res = await fetch('/api/gallery', { credentials: 'include' })
  if (!res.ok) {
    throw new Error('Gagal memuat galeri.')
  }
  const json = (await res.json()) as {
    data?: { items: GalleryItem[]; rooms: RoomHistoryItem[] }
  }
  return {
    items: json.data?.items ?? [],
    rooms: json.data?.rooms ?? [],
  }
}

export async function saveToGallery(params: {
  blob: Blob
  filename: string
  title: string
  layoutId: string
  templateId: string | null
  borderId: string | null
  width: number
  height: number
}): Promise<{ id: string; fileUrl: string }> {
  const form = new FormData()
  form.append('file', params.blob, params.filename)
  form.append('title', params.title)
  form.append('outputType', 'framed')
  form.append('layoutId', params.layoutId)
  if (params.templateId) form.append('templateId', params.templateId)
  if (params.borderId) form.append('borderId', params.borderId)
  form.append('width', String(params.width))
  form.append('height', String(params.height))

  const res = await fetch('/api/gallery', {
    method: 'POST',
    credentials: 'include',
    body: form,
  })
  const json = (await res.json().catch(() => ({}))) as {
    ok?: boolean
    error?: { message?: string }
    data?: { id: string; fileUrl: string }
  }
  if (!res.ok || !json.data) {
    throw new Error(json.error?.message || 'Gagal menyimpan ke galeri.')
  }
  return json.data
}

export async function toggleGalleryVisibility(
  id: string,
  visibility: 'private' | 'unlisted',
): Promise<{ visibility: 'private' | 'unlisted'; shareSlug: string | null }> {
  const res = await fetch(`/api/gallery/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ visibility }),
  })
  if (!res.ok) throw new Error('Gagal mengubah visibilitas foto.')
  const json = (await res.json()) as {
    data: { visibility: 'private' | 'unlisted'; shareSlug: string | null }
  }
  return json.data
}

export async function deleteGalleryItem(id: string): Promise<void> {
  const res = await fetch(`/api/gallery/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
  })
  if (!res.ok) throw new Error('Gagal menghapus foto.')
}
