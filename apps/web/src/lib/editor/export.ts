import { zipSync } from 'fflate'
import { canvasToBlob, loadImage } from '../image'
import { applyBackdropToImage, getBackdrop } from './photoBackdrop'
import { applyFilterToImage, drawDocumentToCanvas, isFilterIdentity, makePlainDoc } from './render'
import type { EditorDoc } from './types'

export type ExportOutput = 'raw' | 'plain' | 'framed' | 'zip'
export type ExportFormat = 'png' | 'jpg'

export interface ExportOptions {
  output: ExportOutput
  format: ExportFormat
  /** Kualitas JPEG 80..100. */
  quality: number
  scale: 1 | 2
  roomCode?: string | null
}

export interface ExportFile {
  name: string
  blob: Blob
}

export interface ExportResult {
  files: ExportFile[]
  notes: string[]
}

export const OUTPUT_LABELS: Record<ExportOutput, { title: string; description: string }> = {
  raw: {
    title: 'Foto mentah',
    description: 'File asli tiap jepretan, tanpa hiasan.',
  },
  plain: {
    title: 'Grid polos',
    description: 'Grid rapi tanpa template, teks, atau stiker.',
  },
  framed: {
    title: 'Hasil hiasan',
    description: 'Strip lengkap dengan template, teks, dan stiker.',
  },
  zip: {
    title: 'Paket ZIP',
    description: 'Semua file sekaligus dalam satu unduhan.',
  },
}

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

export function formatStamp(date = new Date()): string {
  return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}-${pad2(
    date.getHours(),
  )}${pad2(date.getMinutes())}`
}

export function formatCompactDate(date = new Date()): string {
  return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}`
}

export function buildBaseName(
  doc: EditorDoc,
  kind: 'mentah' | 'grid-polos' | 'template',
  stamp = formatStamp(),
): string {
  return `barengbooth_${doc.layoutId}_${stamp}_${kind}`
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

export function dataUrlToJpegBlob(dataUrl: string): Blob {
  return dataUrlToBlob(dataUrl)
}

interface PreparedImages {
  images: (HTMLImageElement | HTMLCanvasElement | null)[]
  customBackgroundImage: HTMLImageElement | null
  stickerImages: Record<string, HTMLImageElement>
}

async function prepareImages(doc: EditorDoc, photos: (string | null)[]): Promise<PreparedImages> {
  const loaded = await Promise.all(
    photos.map((src) => (src ? loadImage(src) : Promise.resolve(null))),
  )
  const backdrop = getBackdrop(doc.backdropId)
  const staged = backdrop
    ? await Promise.all(
        loaded.map(async (image, index) => {
          if (!image) return null
          try {
            const result = await applyBackdropToImage(
              image,
              backdrop.id,
              1600,
              photos[index] ?? String(index),
            )
            return result.image
          } catch {
            return image
          }
        }),
      )
    : loaded
  const identity = isFilterIdentity(doc)
  const images = staged.map((image) => {
    if (!image) return null
    return identity ? image : applyFilterToImage(image, doc, 1600)
  })
  const customBackgroundImage = doc.customBackground ? await loadImage(doc.customBackground) : null
  const stickerImages: Record<string, HTMLImageElement> = {}
  const customStickers = doc.stickers.filter((item) => Boolean(item.src))
  await Promise.all(
    customStickers.map(async (item) => {
      if (!item.src) return
      const image = await loadImage(item.src)
      if (image) stickerImages[item.stickerId] = image
    }),
  )
  return { images, customBackgroundImage, stickerImages }
}

async function renderCanvasBlob(
  canvas: HTMLCanvasElement,
  format: ExportFormat,
  quality: number,
): Promise<Blob> {
  const type = format === 'jpg' ? 'image/jpeg' : 'image/png'
  const blob = await canvasToBlob(canvas, type, format === 'jpg' ? quality / 100 : undefined)
  if (!blob) throw new Error('Gagal membuat file gambar.')
  return blob
}

export async function generateExport(
  doc: EditorDoc,
  photos: (string | null)[],
  options: ExportOptions,
): Promise<ExportResult> {
  const hasPhoto = photos.some((photo) => Boolean(photo))
  if (!hasPhoto) throw new Error('Belum ada foto untuk diekspor.')
  const stamp = formatStamp()
  const notes: string[] = []
  const files: ExportFile[] = []

  if (options.output === 'raw') {
    photos.forEach((photo, index) => {
      if (!photo) return
      const name = `${buildBaseName(doc, 'mentah', stamp)}-${pad2(index + 1)}.jpg`
      files.push({ name, blob: dataUrlToJpegBlob(photo) })
    })
    return { files, notes }
  }

  const prepared = await prepareImages(doc, photos)

  if (options.output === 'plain' || options.output === 'framed') {
    const targetDoc = options.output === 'plain' ? makePlainDoc(doc) : doc
    const rendered = drawDocumentToCanvas(
      targetDoc,
      prepared.images,
      options.scale,
      prepared.customBackgroundImage,
      options.output === 'plain' ? undefined : prepared.stickerImages,
    )
    if (rendered.clamped) {
      notes.push(
        `Skala ${options.scale}x dibatasi sistem agar hasil maksimal ${rendered.width}x${rendered.height} piksel.`,
      )
    }
    const ext = options.format === 'jpg' ? 'jpg' : 'png'
    const kind = options.output === 'plain' ? 'grid-polos' : 'template'
    const blob = await renderCanvasBlob(rendered.canvas, options.format, options.quality)
    files.push({ name: `${buildBaseName(doc, kind, stamp)}.${ext}`, blob })
    return { files, notes }
  }

  // Paket ZIP: mentah + grid polos + hasil hiasan (PNG).
  const zipEntries: Record<string, Uint8Array> = {}
  for (let index = 0; index < photos.length; index += 1) {
    const photo = photos[index]
    if (!photo) continue
    zipEntries[`${buildBaseName(doc, 'mentah', stamp)}-${pad2(index + 1)}.jpg`] = new Uint8Array(
      await dataUrlToJpegBlob(photo).arrayBuffer(),
    )
  }
  const plainDoc = makePlainDoc(doc)
  const plainRendered = drawDocumentToCanvas(
    plainDoc,
    prepared.images,
    options.scale,
    prepared.customBackgroundImage,
  )
  if (plainRendered.clamped) {
    notes.push(
      `Skala ${options.scale}x dibatasi sistem agar hasil maksimal ${plainRendered.width}x${plainRendered.height} piksel.`,
    )
  }
  zipEntries[`${buildBaseName(doc, 'grid-polos', stamp)}.png`] = new Uint8Array(
    await (await renderCanvasBlob(plainRendered.canvas, 'png', 100)).arrayBuffer(),
  )
  const framedRendered = drawDocumentToCanvas(
    doc,
    prepared.images,
    options.scale,
    prepared.customBackgroundImage,
    prepared.stickerImages,
  )
  zipEntries[`${buildBaseName(doc, 'template', stamp)}.png`] = new Uint8Array(
    await (await renderCanvasBlob(framedRendered.canvas, 'png', 100)).arrayBuffer(),
  )
  const zipped = zipSync(zipEntries, { level: 0 })
  const zipName = `barengbooth_${options.roomCode || 'solo'}_${formatCompactDate(new Date())}.zip`
  files.push({
    name: zipName,
    blob: new Blob([zipped as unknown as BlobPart], { type: 'application/zip' }),
  })
  return { files, notes }
}
