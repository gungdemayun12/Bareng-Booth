import type { Env } from '../env'

export interface StoredPhoto {
  body: ArrayBuffer
  contentType: string
  etag: string
  size: number
}

const CHUNK_BYTES = 256 * 1024

type BlobRow = {
  chunk_index: number
  data: string
  content_type: string | null
  etag: string | null
  total_size: number | null
}

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  const step = 0x8000
  for (let offset = 0; offset < bytes.length; offset += step) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + step))
  }
  return btoa(binary)
}

function fromBase64(text: string): Uint8Array {
  const binary = atob(text)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes
}

async function hashEtag(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer)
  const hex = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0'))
  return `"${hex.join('')}"`
}

/** Foto disimpan di R2 bila binding tersedia, atau di tabel D1 `photo_blobs` sebagai cadangan. */
export async function putPhoto(
  env: Env,
  key: string,
  buffer: ArrayBuffer,
  contentType = 'image/jpeg',
): Promise<void> {
  if (env.BUCKET_PRIVATE) {
    await env.BUCKET_PRIVATE.put(key, buffer, { httpMetadata: { contentType } })
    return
  }
  const bytes = new Uint8Array(buffer)
  const etag = await hashEtag(buffer)
  const statements: D1PreparedStatement[] = []
  for (
    let offset = 0, chunkIndex = 0;
    offset < bytes.length;
    offset += CHUNK_BYTES, chunkIndex += 1
  ) {
    const chunk = bytes.subarray(offset, offset + CHUNK_BYTES)
    statements.push(
      env.DB.prepare(
        `INSERT OR REPLACE INTO photo_blobs
          (photo_key, chunk_index, data, content_type, etag, total_size)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ).bind(
        key,
        chunkIndex,
        toBase64(chunk),
        chunkIndex === 0 ? contentType : null,
        chunkIndex === 0 ? etag : null,
        chunkIndex === 0 ? bytes.length : null,
      ),
    )
  }
  if (statements.length > 0) await env.DB.batch(statements)
}

export async function getPhoto(env: Env, key: string): Promise<StoredPhoto | null> {
  if (env.BUCKET_PRIVATE) {
    const object = await env.BUCKET_PRIVATE.get(key)
    if (!object) return null
    return {
      body: await object.arrayBuffer(),
      contentType: object.httpMetadata?.contentType ?? 'image/jpeg',
      etag: object.httpEtag,
      size: object.size,
    }
  }
  const result = await env.DB.prepare(
    `SELECT chunk_index, data, content_type, etag, total_size
     FROM photo_blobs WHERE photo_key = ? ORDER BY chunk_index ASC`,
  )
    .bind(key)
    .all<BlobRow>()
  const rows = result.results ?? []
  const meta = rows[0]
  if (!meta) return null
  const parts = rows.map((row) => fromBase64(row.data))
  const size = meta.total_size ?? parts.reduce((total, part) => total + part.length, 0)
  const merged = new Uint8Array(size)
  let offset = 0
  for (const part of parts) {
    merged.set(part, offset)
    offset += part.length
  }
  return {
    body: merged.buffer,
    contentType: meta.content_type ?? 'image/jpeg',
    etag: meta.etag ?? `"d1-${size}-${rows.length}"`,
    size,
  }
}

export async function deletePhoto(env: Env, key: string): Promise<void> {
  if (env.BUCKET_PRIVATE) {
    await env.BUCKET_PRIVATE.delete(key)
    return
  }
  await env.DB.prepare('DELETE FROM photo_blobs WHERE photo_key = ?').bind(key).run()
}
