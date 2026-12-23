import { zipSync } from 'fflate'
import QRCode from 'qrcode'
import { canvasToBlob, loadImage } from '../image'
import { applyBackdropToImage, getBackdrop } from './photoBackdrop'
import { encodeGif, type GifFrameInput } from './gif'
import {
  applyFilterToImage,
  computeGeometry,
  drawDocument,
  drawDocumentToCanvas,
  isFilterIdentity,
  makePlainDoc,
} from './render'
import type { EditorDoc } from './types'

export type ExportOutput =
  | 'raw'
  | 'plain'
  | 'framed'
  | 'print4r'
  | 'gif'
  | 'boomerang'
  | 'zip'
  | 'live'
export type ExportFormat = 'png' | 'jpg'

export interface ExportOptions {
  output: ExportOutput
  format: ExportFormat
  /** Kualitas JPEG 80..100. */
  quality: number
  scale: 1 | 2
  roomCode?: string | null
  liveClips?: (string[] | null)[]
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
  print4r: {
    title: 'Cetak 4R / 2x6',
    description: 'Lembar cetak 4R (1200x1800 px, 300 DPI) siap print.',
  },
  gif: {
    title: 'GIF animasi',
    description: 'GIF bergerak dari jepretan atau klip Live Photo.',
  },
  boomerang: {
    title: 'Boomerang',
    description: 'GIF memantul maju-mundur untuk efek boomerang.',
  },
  live: {
    title: 'Video Live Photo',
    description: 'Video bergerak berbingkai dari rekaman di balik layar.',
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

const GIF_MAX_EDGE = 440

function fitCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (maxWidth <= 0) return ''
  if (ctx.measureText(text).width <= maxWidth) return text
  let low = 0
  let high = text.length
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    if (ctx.measureText(`${text.slice(0, mid)}…`).width <= maxWidth) {
      low = mid
    } else {
      high = mid - 1
    }
  }
  return `${text.slice(0, Math.max(0, low)).trimEnd()}…`
}

async function drawPrintFooter(
  ctx: CanvasRenderingContext2D,
  doc: EditorDoc,
  sheetW: number,
  sheetH: number,
  footerH: number,
  roomCode: string | null | undefined,
): Promise<void> {
  const footerTop = sheetH - footerH
  ctx.save()
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, footerTop, sheetW, footerH)
  ctx.strokeStyle = '#d4d0d8'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(40, footerTop + 1)
  ctx.lineTo(sheetW - 40, footerTop + 1)
  ctx.stroke()

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://barengbooth.zenvara.workers.dev'
  const joinUrl = roomCode ? `${origin}/ruang/${roomCode}` : origin
  let qrImage: HTMLImageElement | null = null
  try {
    const dataUrl = await QRCode.toDataURL(joinUrl, {
      width: 320,
      margin: 1,
      color: { dark: '#1a1625', light: '#ffffff' },
    })
    qrImage = await loadImage(dataUrl)
  } catch {
    qrImage = null
  }

  const qrSize = 126
  const qrX = sheetW - 48 - qrSize
  const qrY = footerTop + 18
  if (qrImage) {
    ctx.drawImage(qrImage, qrX, qrY, qrSize, qrSize)
    ctx.fillStyle = '#5c556a'
    ctx.font = '600 17px system-ui, -apple-system, "Segoe UI", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(roomCode ? `Scan · Room ${roomCode}` : 'Scan · BarengBooth', qrX + qrSize / 2, qrY + qrSize + 24)
  }

  const textX = 56
  const maxTextW = (qrImage ? qrX - 30 : sheetW - 56) - textX
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'

  ctx.fillStyle = '#1a1625'
  ctx.font = '700 38px Georgia, "Times New Roman", serif'
  const title = doc.dynamic.title?.trim() || 'BarengBooth'
  ctx.fillText(fitCanvasText(ctx, title, maxTextW), textX, footerTop + 66)

  const dateLabel = doc.dynamic.date?.trim() ?? ''
  const namesLabel = doc.dynamic.names?.trim() ?? ''
  const subtitle = [dateLabel, namesLabel].filter(Boolean).join(' · ')
  if (subtitle) {
    ctx.fillStyle = '#3f3a4a'
    ctx.font = '500 25px system-ui, -apple-system, "Segoe UI", sans-serif'
    ctx.fillText(fitCanvasText(ctx, subtitle, maxTextW), textX, footerTop + 108)
  }

  ctx.fillStyle = '#6b6478'
  ctx.font = '600 19px system-ui, -apple-system, "Segoe UI", sans-serif'
  const brand = roomCode ? `BarengBooth · Room ${roomCode}` : 'BarengBooth · Photobooth online'
  ctx.fillText(fitCanvasText(ctx, brand, maxTextW), textX, footerTop + 146)
  ctx.restore()
}

async function buildAnimatedGif(
  doc: EditorDoc,
  prepared: PreparedImages,
  photos: (string | null)[],
  options: ExportOptions,
  stamp: string,
): Promise<ExportResult> {
  const notes: string[] = []
  const files: ExportFile[] = []
  const boomerang = options.output === 'boomerang'
  const clips = options.liveClips ?? []
  const hasMotion = clips.some((clip) => Array.isArray(clip) && clip.length > 1)

  const geometry = computeGeometry(doc)
  const scale = Math.min(1, GIF_MAX_EDGE / Math.max(geometry.width, geometry.height))
  const width = Math.max(2, Math.round(geometry.width * scale))
  const height = Math.max(2, Math.round(geometry.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Kanvas GIF tidak didukung di browser ini.')

  const identity = isFilterIdentity(doc)
  const cellFrames: (CanvasImageSource | null)[][] = await Promise.all(
    photos.map(async (fallback, cellIndex) => {
      const clip = clips[cellIndex]
      if (clip && clip.length > 1) {
        const loaded = await Promise.all(
          clip.map(async (src) => {
            const image = await loadImage(src)
            if (!image) return null
            return identity ? image : applyFilterToImage(image, doc, 900)
          }),
        )
        return loaded
      }
      const preparedImage = prepared.images[cellIndex] ?? null
      if (preparedImage) return [preparedImage]
      if (!fallback) return []
      const image = await loadImage(fallback)
      return image ? [identity ? image : applyFilterToImage(image, doc, 900)] : []
    }),
  )

  interface FrameDescriptor {
    tick: number
    zoom: number
  }
  let sequence: FrameDescriptor[]
  if (hasMotion) {
    const maxFrames = Math.max(1, ...cellFrames.map((frames) => frames.length))
    const raw = Array.from({ length: maxFrames }, (_, tick) => ({ tick, zoom: 1 }))
    sequence = boomerang && raw.length > 2 ? [...raw, ...raw.slice(1, -1).reverse()] : raw
  } else {
    // Tanpa klip: beri gerakan zoom halus agar GIF tetap terasa hidup.
    const steps = 8
    const raw = Array.from({ length: steps }, (_, index) => ({
      tick: 0,
      zoom: 1 + 0.055 * (index / (steps - 1)),
    }))
    sequence = [...raw, ...raw.slice(0, -1).reverse()]
  }

  const gifFrames: GifFrameInput[] = []
  for (const frame of sequence) {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, width, height)
    const drawScale = scale * frame.zoom
    const offsetX = (width - geometry.width * drawScale) / 2
    const offsetY = (height - geometry.height * drawScale) / 2
    ctx.setTransform(drawScale, 0, 0, drawScale, offsetX, offsetY)
    const frameImages = cellFrames.map((frames) => {
      if (frames.length === 0) return null
      if (frames.length === 1) return frames[0] ?? null
      return frames[frame.tick % frames.length] ?? frames[0] ?? null
    })
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    drawDocument(ctx, doc, {
      images: frameImages,
      customBackgroundImage: prepared.customBackgroundImage,
      stickerImages: prepared.stickerImages,
    })
    const imageData = ctx.getImageData(0, 0, width, height)
    gifFrames.push({ data: imageData.data, width, height })
  }

  const bytes = encodeGif(gifFrames, { delayMs: boomerang ? 90 : 140, loop: 0 })
  const blob = new Blob([bytes as unknown as BlobPart], { type: 'image/gif' })
  const suffix = boomerang ? 'boomerang' : 'anim'
  files.push({ name: `${buildBaseName(doc, 'template', stamp)}_${suffix}.gif`, blob })
  notes.push(
    boomerang
      ? 'Boomerang diputar maju-mundur sebagai GIF berulang.'
      : hasMotion
        ? 'GIF animasi memakai klip Live Photo bila tersedia, atau foto sebagai fallback.'
        : 'GIF animasi dibuat dari foto dengan gerakan zoom halus.',
  )
  return { files, notes }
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

  if (options.output === 'print4r') {
    const rendered = drawDocumentToCanvas(
      doc,
      prepared.images,
      2,
      prepared.customBackgroundImage,
      prepared.stickerImages,
    )
    const sheetW = 1200
    const sheetH = 1800
    const footerH = 188
    const contentH = sheetH - footerH
    const sheet = document.createElement('canvas')
    sheet.width = sheetW
    sheet.height = sheetH
    const ctx = sheet.getContext('2d')
    if (!ctx) throw new Error('Gagal menyiapkan kanvas cetak 4R.')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, sheetW, sheetH)

    const ratio = rendered.width / rendered.height
    if (ratio <= 0.6) {
      // Strip vertikal 2x6 inci: pasang 2 strip berdampingan di lembar 4R (4x6 inci).
      const padX = 28
      const padY = 24
      const slotW = sheetW / 2 - padX * 2
      const slotH = contentH - padY * 2
      const scale = Math.min(slotW / rendered.width, slotH / rendered.height)
      const drawW = Math.round(rendered.width * scale)
      const drawH = Math.round(rendered.height * scale)
      const dy = Math.round((contentH - drawH) / 2)
      ctx.drawImage(rendered.canvas, Math.round(sheetW / 4 - drawW / 2), dy, drawW, drawH)
      ctx.drawImage(rendered.canvas, Math.round((sheetW * 3) / 4 - drawW / 2), dy, drawW, drawH)
      ctx.save()
      ctx.strokeStyle = '#d4d0d8'
      ctx.lineWidth = 2
      ctx.setLineDash([12, 10])
      ctx.beginPath()
      ctx.moveTo(sheetW / 2, 16)
      ctx.lineTo(sheetW / 2, contentH - 16)
      ctx.stroke()
      ctx.restore()
      notes.push('Lembar 4R berisi 2 strip (ukuran 2x6 inci) dengan garis potong di tengah.')
    } else {
      const margin = 44
      const scale = Math.min(
        (sheetW - margin * 2) / rendered.width,
        (contentH - margin * 2) / rendered.height,
      )
      const drawW = Math.round(rendered.width * scale)
      const drawH = Math.round(rendered.height * scale)
      ctx.drawImage(
        rendered.canvas,
        Math.round((sheetW - drawW) / 2),
        Math.round((contentH - drawH) / 2),
        drawW,
        drawH,
      )
    }
    await drawPrintFooter(ctx, doc, sheetW, sheetH, footerH, options.roomCode)
    notes.push('Lembar cetak 4R (1200x1800 px, 300 DPI) siap dibawa ke tempat print.')
    notes.push('Footer 4R memuat QR room dan judul/tanggal event.')
    const ext = options.format === 'jpg' ? 'jpg' : 'png'
    const blob = await renderCanvasBlob(sheet, options.format, options.quality)
    files.push({ name: `${buildBaseName(doc, 'template', stamp)}_4R.${ext}`, blob })
    return { files, notes }
  }

  if (options.output === 'gif' || options.output === 'boomerang') {
    return buildAnimatedGif(doc, prepared, photos, options, stamp)
  }

  if (options.output === 'live') {
    const clips = options.liveClips ?? []
    const maxFrames = Math.max(
      1,
      ...clips.map((clip) => (Array.isArray(clip) ? clip.length : 0)),
    )
    if (maxFrames <= 1) {
      throw new Error('Belum ada rekaman Live Photo di sesi ini.')
    }
    if (typeof MediaRecorder === 'undefined') {
      throw new Error('Browser ini belum mendukung ekspor video Live Photo.')
    }
    const geometry = computeGeometry(doc)
    const videoScale = Math.min(1, 1080 / Math.max(geometry.width, geometry.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(2, Math.round((geometry.width * videoScale) / 2) * 2)
    canvas.height = Math.max(2, Math.round((geometry.height * videoScale) / 2) * 2)
    const ctx = canvas.getContext('2d')
    if (!ctx || typeof canvas.captureStream !== 'function') {
      throw new Error('Kanvas video tidak didukung di browser ini.')
    }

    const identity = isFilterIdentity(doc)
    const loadedClips = await Promise.all(
      photos.map(async (fallback, cellIndex) => {
        const clip = clips[cellIndex]
        const sources = clip && clip.length > 0 ? clip : fallback ? [fallback] : []
        const imgs = await Promise.all(sources.map((src) => loadImage(src)))
        return imgs.map((img) => {
          if (!img) return null
          return identity ? img : applyFilterToImage(img, doc, 900)
        })
      }),
    )

    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : ''
    const stream = canvas.captureStream(12)
    const recorder = mimeType
      ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2_500_000 })
      : new MediaRecorder(stream)
    const chunks: BlobPart[] = []
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data)
    }

    const done = new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        resolve(new Blob(chunks, { type: mimeType || 'video/webm' }))
      }
    })

    recorder.start()
    const totalTicks = maxFrames * 3
    for (let tick = 0; tick < totalTicks; tick += 1) {
      const frameImages = loadedClips.map((frames) => {
        if (frames.length === 0) return null
        return frames[tick % frames.length] ?? frames[0] ?? null
      })
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.setTransform(videoScale, 0, 0, videoScale, 0, 0)
      drawDocument(ctx, doc, {
        images: frameImages,
        customBackgroundImage: prepared.customBackgroundImage,
        stickerImages: prepared.stickerImages,
      })
      await new Promise((resolve) => window.setTimeout(resolve, 180))
    }
    recorder.stop()
    const videoBlob = await done
    for (const track of stream.getTracks()) track.stop()
    files.push({ name: `${buildBaseName(doc, 'template', stamp)}_live.webm`, blob: videoBlob })
    notes.push('Video Live Photo direkam dalam format WebM berbingkai lengkap.')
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
