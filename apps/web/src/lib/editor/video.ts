import { loadImage } from '../image'
import { generateExport } from './export'
import { applyBackdropToImage, getBackdrop } from './photoBackdrop'
import { applyFilterToImage } from './render'
import type { EditorDoc } from './types'

export type VideoMotion = 'zoom' | 'still'

export interface VideoOptions {
  secondsPerSlide: number
  motion: VideoMotion
  includeFrame: boolean
}

export interface VideoResult {
  blob: Blob
  extension: 'webm' | 'mp4'
  mime: string
  duration: number
  width: number
  height: number
}

const VIDEO_WIDTH = 720
const VIDEO_HEIGHT = 960
const FRAME_RATE = 30
const FADE_SECONDS = 0.12

export function pickVideoMime(): string | null {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return null
  const candidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4']
  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime)) ?? null
}

export function canRecordVideo(): boolean {
  if (typeof document === 'undefined') return false
  const canvas = document.createElement('canvas')
  return typeof canvas.captureStream === 'function' && pickVideoMime() !== null
}

interface Slide {
  image: CanvasImageSource & { width: number; height: number }
  contain: boolean
}

async function prepareSlides(
  doc: EditorDoc,
  photos: (string | null)[],
  includeFrame: boolean,
): Promise<{ slides: Slide[]; cleanup: () => void }> {
  const objectUrls: string[] = []
  const cleanup = (): void => {
    for (const url of objectUrls) URL.revokeObjectURL(url)
  }

  try {
    const backdrop = getBackdrop(doc.backdropId)
    const filled = photos
      .map((photo, index) => ({ photo, index }))
      .filter((entry): entry is { photo: string; index: number } => Boolean(entry.photo))

    const slides: Slide[] = []
    for (const entry of filled) {
      const image = await loadImage(entry.photo)
      if (!image) continue
      let staged: HTMLImageElement | HTMLCanvasElement = image
      if (backdrop) {
        try {
          const result = await applyBackdropToImage(image, backdrop.id, 1200, entry.photo)
          staged = result.image
        } catch {
          staged = image
        }
      }
      const filtered = applyFilterToImage(staged, doc, 1200)
      slides.push({ image: filtered, contain: false })
    }

    if (slides.length === 0) throw new Error('Belum ada foto untuk dijadikan video.')

    if (includeFrame) {
      const generated = await generateExport(doc, photos, {
        output: 'framed',
        format: 'png',
        quality: 100,
        scale: 1,
      })
      const file = generated.files[0]
      if (file) {
        const url = URL.createObjectURL(file.blob)
        objectUrls.push(url)
        const framed = await loadImage(url)
        if (framed) slides.push({ image: framed, contain: true })
      }
    }

    return { slides, cleanup }
  } catch (error) {
    cleanup()
    throw error
  }
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  image: Slide['image'],
  progress: number,
  motion: VideoMotion,
): void {
  const width = image.width || 1
  const height = image.height || 1
  const zoom = motion === 'zoom' ? 1.05 + progress * 0.07 : 1.04
  const scale = Math.max(VIDEO_WIDTH / width, VIDEO_HEIGHT / height) * zoom
  const drawWidth = width * scale
  const drawHeight = height * scale
  const drift = motion === 'zoom' ? (progress - 0.5) * 18 : 0
  ctx.drawImage(
    image,
    (VIDEO_WIDTH - drawWidth) / 2 + drift,
    (VIDEO_HEIGHT - drawHeight) / 2 - drift * 0.4,
    drawWidth,
    drawHeight,
  )
}

function drawContain(ctx: CanvasRenderingContext2D, image: Slide['image']): void {
  const width = image.width || 1
  const height = image.height || 1
  const padding = 44
  const scale = Math.min((VIDEO_WIDTH - padding * 2) / width, (VIDEO_HEIGHT - padding * 2) / height)
  const drawWidth = width * scale
  const drawHeight = height * scale
  ctx.drawImage(
    image,
    (VIDEO_WIDTH - drawWidth) / 2,
    (VIDEO_HEIGHT - drawHeight) / 2,
    drawWidth,
    drawHeight,
  )
}

/**
 * Merekam slideshow foto menjadi video loop. Perekaman berjalan real-time
 * mengikuti durasi tiap slide karena MediaRecorder merekam stream kanvas.
 */
export async function recordPhotoVideo(
  doc: EditorDoc,
  photos: (string | null)[],
  options: VideoOptions,
  onProgress?: (progress: number) => void,
): Promise<VideoResult> {
  const mime = pickVideoMime()
  if (!mime) throw new Error('Browser ini belum mendukung perekaman video di kanvas.')
  const { slides, cleanup } = await prepareSlides(doc, photos, options.includeFrame)
  const seconds = Math.max(0.6, Math.min(2.4, options.secondsPerSlide))
  const totalSeconds = slides.length * seconds

  const canvas = document.createElement('canvas')
  canvas.width = VIDEO_WIDTH
  canvas.height = VIDEO_HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    cleanup()
    throw new Error('Kanvas video tidak tersedia.')
  }

  const drawAt = (elapsed: number): void => {
    const slideIndex = Math.min(slides.length - 1, Math.floor(elapsed / seconds))
    const slide = slides[slideIndex]
    if (!slide) return
    const progress = Math.min(1, (elapsed - slideIndex * seconds) / seconds)
    const isLast = slideIndex === slides.length - 1
    const fadeIn = Math.min(1, progress / (FADE_SECONDS / seconds))
    const fadeOut = isLast ? 1 : Math.min(1, (1 - progress) / (FADE_SECONDS / seconds))
    const alpha = Math.max(0, Math.min(fadeIn, fadeOut))

    ctx.save()
    ctx.globalAlpha = 1
    ctx.fillStyle = '#09090b'
    ctx.fillRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT)
    ctx.globalAlpha = alpha
    if (slide.contain) drawContain(ctx, slide.image)
    else drawCover(ctx, slide.image, progress, options.motion)
    ctx.restore()
  }

  const stream = canvas.captureStream(FRAME_RATE)
  let recorder: MediaRecorder
  try {
    recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 })
  } catch {
    stream.getTracks().forEach((track) => track.stop())
    cleanup()
    throw new Error('Perekam video tidak bisa dimulai di browser ini.')
  }

  const chunks: Blob[] = []
  const finished = new Promise<Blob>((resolve, reject) => {
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data)
    }
    recorder.onerror = () => reject(new Error('Perekaman video gagal di tengah jalan.'))
    recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || mime }))
  })

  drawAt(0)
  recorder.start(120)
  const startedAt = performance.now()

  await new Promise<void>((resolve) => {
    const tick = (): void => {
      const elapsed = (performance.now() - startedAt) / 1000
      if (elapsed >= totalSeconds) {
        drawAt(totalSeconds - 0.001)
        onProgress?.(1)
        resolve()
        return
      }
      drawAt(elapsed)
      onProgress?.(elapsed / totalSeconds)
      window.setTimeout(tick, 1000 / FRAME_RATE)
    }
    tick()
  })

  await new Promise((resolve) => window.setTimeout(resolve, 140))
  recorder.stop()
  stream.getTracks().forEach((track) => track.stop())

  try {
    const blob = await finished
    cleanup()
    return {
      blob,
      extension: mime.includes('mp4') ? 'mp4' : 'webm',
      mime,
      duration: totalSeconds,
      width: VIDEO_WIDTH,
      height: VIDEO_HEIGHT,
    }
  } catch (error) {
    cleanup()
    throw error
  }
}
