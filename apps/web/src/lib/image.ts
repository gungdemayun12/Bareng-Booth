/** Utilitas kanvas kecil yang dipakai studio solo dan (nanti) penyusun strip. */

export function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = src
  })
}

/** Gambar `image` memenuhi kotak tanpa merusak rasio (crop tengah). */
export function drawImageCover(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource & { width: number; height: number },
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const scale = Math.max(width / image.width, height / image.height)
  const drawWidth = image.width * scale
  const drawHeight = image.height * scale
  ctx.drawImage(
    image,
    x + (width - drawWidth) / 2,
    y + (height - drawHeight) / 2,
    drawWidth,
    drawHeight,
  )
}

export interface CaptureOptions {
  /** Sisi terpanjang maksimum, default 1600 px sesuai LIMITS.CAPTURE_MAX_EDGE. */
  maxEdge?: number
  /** Balik horizontal, mengikuti pratinjau cermin. */
  mirror?: boolean
  quality?: number
  /** Kecerahan kamera dalam persen (50-150), default 100. */
  brightness?: number
  /** Filter CSS tambahan, misalnya hasil `filterCss(filterId)`. */
  filter?: string
}

/** Ambil satu frame dari elemen video sebagai data URL JPEG. */
export function captureVideoFrame(
  video: HTMLVideoElement,
  options: CaptureOptions = {},
): string | null {
  const { maxEdge = 1600, mirror = false, quality = 0.9, brightness = 100, filter } = options
  const sourceWidth = video.videoWidth
  const sourceHeight = video.videoHeight
  if (!sourceWidth || !sourceHeight) return null

  const scale = Math.min(1, maxEdge / Math.max(sourceWidth, sourceHeight))
  const width = Math.round(sourceWidth * scale)
  const height = Math.round(sourceHeight * scale)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const cssFilter = [
    filter,
    brightness !== 100 ? `brightness(${brightness}%)` : undefined,
  ]
    .filter(Boolean)
    .join(' ')
  if (cssFilter) ctx.filter = cssFilter

  if (mirror) {
    ctx.translate(width, 0)
    ctx.scale(-1, 1)
  }
  ctx.drawImage(video, 0, 0, width, height)
  return canvas.toDataURL('image/jpeg', quality)
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type = 'image/png',
  quality?: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality)
  })
}

/** Unduh blob sebagai file tanpa meninggalkan elemen di DOM. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.rel = 'noopener'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 4000)
}
