import { TEMPLATES } from './templates'

type PreviewSetId = 'a' | 'b' | 'c' | 'd' | 'e' | 'f'

interface PreviewSet {
  readonly prefix: string
  readonly count: number
}

const PREVIEW_SETS: Record<PreviewSetId, PreviewSet> = {
  a: { prefix: 'duo-a', count: 4 },
  b: { prefix: 'duo-b', count: 4 },
  c: { prefix: 'people-c', count: 6 },
  d: { prefix: 'people-d', count: 6 },
  e: { prefix: 'people-e', count: 6 },
  f: { prefix: 'people-f', count: 6 },
}

const SET_ORDER: PreviewSetId[] = ['a', 'b', 'c', 'd', 'e', 'f']

const cache = new Map<PreviewSetId, HTMLImageElement[]>()
const pending = new Map<PreviewSetId, Promise<void>>()

function hashString(value: string): number {
  let hash = 0
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0
  }
  return hash
}

function setForTemplate(templateId: string | null): PreviewSetId {
  if (!templateId) return 'a'
  // Giliran per urutan katalog: template bersebelahan selalu dapat set orang berbeda.
  const index = TEMPLATES.findIndex((template) => template.id === templateId)
  if (index >= 0) return SET_ORDER[index % SET_ORDER.length]!
  return SET_ORDER[hashString(templateId) % SET_ORDER.length]!
}

function loadSet(set: PreviewSetId): Promise<void> {
  const ready = pending.get(set)
  if (ready) return ready
  const { prefix, count } = PREVIEW_SETS[set]
  const task = Promise.all(
    Array.from({ length: count }, (_, pose) => {
      return new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image()
        img.decoding = 'async'
        img.onload = () => resolve(img)
        img.onerror = () => resolve(null)
        img.src = `/preview/${prefix}-${pose + 1}.jpg`
      })
    }),
  ).then((images) => {
    if (images.every((img): img is HTMLImageElement => img !== null)) {
      cache.set(set, images)
    }
  })
  pending.set(set, task)
  return task
}

/** Memuat foto contoh realistis untuk satu template; selalu selesai walau gambar gagal. */
export function preloadPreviewPhotos(templateId: string | null): Promise<void> {
  return loadSet(setForTemplate(templateId))
}

/**
 * Foto contoh realistis yang sudah siap untuk jumlah sel layout.
 * Mengembalikan null saat gambar belum selesai dimuat agar pemanggil memakai fallback.
 */
export function getPreviewPhotos(
  templateId: string | null,
  count: number,
): Array<HTMLImageElement | HTMLCanvasElement> | null {
  const set = setForTemplate(templateId)
  const images = cache.get(set)
  const first = images?.[0]
  if (!images || !first) return null
  const start = hashString(templateId ?? 'default') % images.length
  return Array.from(
    { length: count },
    (_, index) => images[(start + index) % images.length] ?? first,
  )
}
