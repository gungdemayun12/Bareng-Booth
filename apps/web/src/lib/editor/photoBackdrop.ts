import type { ImageSegmenter } from '@mediapipe/tasks-vision'

export type BackdropGroup = 'studio' | 'korden'

export interface BackdropPreset {
  id: string
  name: string
  group: BackdropGroup
  /** Gradien CSS untuk pratinjau di panel editor. */
  swatch: string
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void
}

export type BackdropState = 'idle' | 'loading' | 'ready' | 'partial' | 'error'

export interface BackdropResult {
  image: HTMLCanvasElement | HTMLImageElement
  personDetected: boolean
}

interface StudioTint {
  top: string
  middle: string
  bottom: string
  glow: string
  vignette: number
  swatch: string
}

function studioPreset(id: string, name: string, tint: StudioTint): BackdropPreset {
  return {
    id,
    name,
    group: 'studio',
    swatch: tint.swatch,
    draw(ctx, width, height) {
      const base = ctx.createLinearGradient(0, 0, 0, height)
      base.addColorStop(0, tint.top)
      base.addColorStop(0.55, tint.middle)
      base.addColorStop(1, tint.bottom)
      ctx.fillStyle = base
      ctx.fillRect(0, 0, width, height)

      const minDim = Math.min(width, height)
      const maxDim = Math.max(width, height)
      const glow = ctx.createRadialGradient(
        width * 0.5,
        height * 0.34,
        minDim * 0.05,
        width * 0.5,
        height * 0.34,
        maxDim * 0.62,
      )
      glow.addColorStop(0, tint.glow)
      glow.addColorStop(1, 'rgba(255, 255, 255, 0)')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, width, height)

      const vignette = ctx.createRadialGradient(
        width * 0.5,
        height * 0.46,
        minDim * 0.32,
        width * 0.5,
        height * 0.46,
        maxDim * 0.78,
      )
      vignette.addColorStop(0, 'rgba(0, 0, 0, 0)')
      vignette.addColorStop(1, `rgba(0, 0, 0, ${tint.vignette})`)
      ctx.fillStyle = vignette
      ctx.fillRect(0, 0, width, height)
    },
  }
}

interface CurtainTint {
  sheen: string
  light: string
  mid: string
  dark: string
  deep: string
}

function curtainSwatch(tint: CurtainTint): string {
  const folds = `repeating-linear-gradient(90deg, ${tint.dark} 0px, ${tint.light} 10px, ${tint.sheen} 15px, ${tint.mid} 22px, ${tint.deep} 30px, ${tint.mid} 38px, ${tint.dark} 44px)`
  const shade = `linear-gradient(180deg, rgba(10, 8, 18, 0.45) 0%, rgba(10, 8, 18, 0.16) 16%, rgba(10, 8, 18, 0) 32%, rgba(10, 8, 18, 0.28) 100%)`
  return `${shade}, ${folds}`
}

function foldGradient(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  foldCount: number,
  tint: CurtainTint,
): CanvasGradient {
  const gradient = ctx.createLinearGradient(x0, 0, x1, 0)
  const stop = (position: number, color: string): void => {
    gradient.addColorStop(Math.min(1, Math.max(0, position)), color)
  }
  for (let fold = 0; fold < foldCount; fold += 1) {
    const start = fold / foldCount
    const span = 1 / foldCount
    stop(start, tint.dark)
    stop(start + span * 0.24, tint.light)
    stop(start + span * 0.38, tint.sheen)
    stop(start + span * 0.52, tint.light)
    stop(start + span * 0.68, tint.mid)
    stop(start + span * 0.84, tint.deep)
    stop(start + span * 0.96, tint.dark)
  }
  stop(1, tint.dark)
  return gradient
}

function fillFabric(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  foldCount: number,
  tint: CurtainTint,
): void {
  ctx.fillStyle = foldGradient(ctx, x, x + width, foldCount, tint)
  ctx.fillRect(x, y, width, height)
}

/** Korden satin dengan lipatan vertikal, cahaya dari atas, dan valance bergelombang. */
function drawCurtain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  tint: CurtainTint,
): void {
  const folds = Math.max(6, Math.round((width / height) * 9))
  fillFabric(ctx, 0, 0, width, height, folds, tint)

  const minDim = Math.min(width, height)
  const maxDim = Math.max(width, height)
  const glow = ctx.createRadialGradient(
    width * 0.5,
    height * 0.2,
    minDim * 0.04,
    width * 0.5,
    height * 0.2,
    maxDim * 0.72,
  )
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.24)')
  glow.addColorStop(0.55, 'rgba(255, 255, 255, 0.06)')
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, width, height)

  const depth = ctx.createLinearGradient(0, 0, 0, height)
  depth.addColorStop(0, 'rgba(0, 0, 0, 0.06)')
  depth.addColorStop(0.6, 'rgba(0, 0, 0, 0)')
  depth.addColorStop(1, 'rgba(0, 0, 0, 0.36)')
  ctx.fillStyle = depth
  ctx.fillRect(0, 0, width, height)

  const valanceHeight = Math.max(18, height * 0.13)
  const swags = Math.max(3, Math.round((width / height) * 3.2))
  const shoulderY = valanceHeight * 0.62
  const valance = new Path2D()
  valance.moveTo(0, 0)
  valance.lineTo(width, 0)
  valance.lineTo(width, shoulderY)
  for (let swag = swags; swag > 0; swag -= 1) {
    const right = (width * swag) / swags
    const left = (width * (swag - 1)) / swags
    valance.quadraticCurveTo((left + right) / 2, valanceHeight * 1.52, left, shoulderY)
  }
  valance.closePath()

  const dropShadow = ctx.createLinearGradient(0, shoulderY, 0, valanceHeight * 1.46)
  dropShadow.addColorStop(0, 'rgba(0, 0, 0, 0.4)')
  dropShadow.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = dropShadow
  ctx.fillRect(0, shoulderY, width, valanceHeight * 0.64)

  ctx.save()
  ctx.clip(valance)
  fillFabric(ctx, 0, 0, width, valanceHeight * 1.16, Math.max(8, Math.round(folds * 1.5)), tint)
  const valanceShade = ctx.createLinearGradient(0, 0, 0, valanceHeight * 1.12)
  valanceShade.addColorStop(0, 'rgba(255, 255, 255, 0.18)')
  valanceShade.addColorStop(0.45, 'rgba(0, 0, 0, 0.02)')
  valanceShade.addColorStop(1, 'rgba(0, 0, 0, 0.32)')
  ctx.fillStyle = valanceShade
  ctx.fillRect(0, 0, width, valanceHeight * 1.2)
  ctx.restore()

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)'
  ctx.lineWidth = Math.max(1, height * 0.0035)
  ctx.stroke(valance)
}

function curtainPreset(id: string, name: string, tint: CurtainTint): BackdropPreset {
  return {
    id,
    name,
    group: 'korden',
    swatch: curtainSwatch(tint),
    draw(ctx, width, height) {
      drawCurtain(ctx, width, height, tint)
    },
  }
}

export const BACKDROP_LIST: BackdropPreset[] = [
  studioPreset('merah', 'Merah', {
    top: '#ea5062',
    middle: '#cc2b40',
    bottom: '#a01a2f',
    glow: 'rgba(255, 196, 186, 0.34)',
    vignette: 0.28,
    swatch: 'radial-gradient(circle at 50% 32%, #ea5062, #cc2b40 58%, #a01a2f)',
  }),
  studioPreset('biru', 'Biru', {
    top: '#5596ee',
    middle: '#2a63c4',
    bottom: '#1b4288',
    glow: 'rgba(196, 224, 255, 0.34)',
    vignette: 0.3,
    swatch: 'radial-gradient(circle at 50% 32%, #5596ee, #2a63c4 58%, #1b4288)',
  }),
  studioPreset('putih', 'Putih', {
    top: '#ffffff',
    middle: '#f1f2f5',
    bottom: '#d6dae2',
    glow: 'rgba(255, 255, 255, 0.55)',
    vignette: 0.16,
    swatch: 'radial-gradient(circle at 50% 32%, #ffffff, #f1f2f5 58%, #d6dae2)',
  }),
  studioPreset('abu', 'Abu studio', {
    top: '#adb1bb',
    middle: '#828793',
    bottom: '#5b606c',
    glow: 'rgba(238, 241, 248, 0.32)',
    vignette: 0.28,
    swatch: 'radial-gradient(circle at 50% 32%, #adb1bb, #828793 58%, #5b606c)',
  }),
  studioPreset('krem', 'Krem', {
    top: '#f8eedd',
    middle: '#e6d2b2',
    bottom: '#c7ac82',
    glow: 'rgba(255, 249, 235, 0.45)',
    vignette: 0.22,
    swatch: 'radial-gradient(circle at 50% 32%, #f8eedd, #e6d2b2 58%, #c7ac82)',
  }),
  studioPreset('hijau', 'Hijau', {
    top: '#58b899',
    middle: '#2f8069',
    bottom: '#1d594a',
    glow: 'rgba(208, 255, 236, 0.3)',
    vignette: 0.3,
    swatch: 'radial-gradient(circle at 50% 32%, #58b899, #2f8069 58%, #1d594a)',
  }),
  curtainPreset('korden-merah', 'Korden Merah', {
    sheen: '#ffb3b8',
    light: '#e85264',
    mid: '#c0273d',
    dark: '#7a1024',
    deep: '#470814',
  }),
  curtainPreset('korden-biru', 'Korden Biru', {
    sheen: '#b3d4ff',
    light: '#4b87e8',
    mid: '#2458b8',
    dark: '#123578',
    deep: '#091f4d',
  }),
  curtainPreset('korden-hitam', 'Korden Hitam', {
    sheen: '#8a8aa6',
    light: '#454560',
    mid: '#262636',
    dark: '#12121c',
    deep: '#06060b',
  }),
  curtainPreset('korden-emas', 'Korden Emas', {
    sheen: '#fff0b8',
    light: '#e8bb55',
    mid: '#b98a2f',
    dark: '#7e5a19',
    deep: '#4a320c',
  }),
  curtainPreset('korden-hijau', 'Korden Hijau', {
    sheen: '#b8f5da',
    light: '#49b58e',
    mid: '#237f62',
    dark: '#125341',
    deep: '#092f26',
  }),
  curtainPreset('korden-pink', 'Korden Merah Muda', {
    sheen: '#ffe0eb',
    light: '#f58cb3',
    mid: '#cc5286',
    dark: '#8f2c5a',
    deep: '#591538',
  }),
]

export const BACKDROP_MAP: Record<string, BackdropPreset> = Object.fromEntries(
  BACKDROP_LIST.map((preset) => [preset.id, preset]),
)

export function getBackdrop(id: string | null | undefined): BackdropPreset | null {
  if (!id) return null
  return BACKDROP_MAP[id] ?? null
}

const WASM_BASE = '/mediapipe/wasm'
const MODEL_URL = '/models/selfie_segmenter.tflite'
const SEGMENT_EDGE = 512
const EDGE_LOW = 0.34
const EDGE_HIGH = 0.9
const MIN_PERSON_COVERAGE = 0.015
const MIN_COMPONENT_RATIO = 0.0015

let segmenterPromise: Promise<ImageSegmenter> | null = null

async function getSegmenter(): Promise<ImageSegmenter> {
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      const vision = await import('@mediapipe/tasks-vision')
      const fileset = await vision.FilesetResolver.forVisionTasks(WASM_BASE)
      return vision.ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
        runningMode: 'IMAGE',
        outputConfidenceMasks: true,
        outputCategoryMask: false,
      })
    })().catch((error: unknown) => {
      segmenterPromise = null
      throw error
    })
  }
  return segmenterPromise
}

/** Mulai unduh runtime segmentasi lebih awal supaya pilihan pertama tidak lama menunggu. */
export function preloadBackdropRuntime(): void {
  void getSegmenter().catch(() => undefined)
}

function smoothstep(value: number): number {
  const t = Math.min(1, Math.max(0, (value - EDGE_LOW) / (EDGE_HIGH - EDGE_LOW)))
  return t * t * (3 - 2 * t)
}

function sourceSize(source: HTMLImageElement | HTMLCanvasElement): {
  width: number
  height: number
} {
  if (source instanceof HTMLImageElement) {
    return {
      width: source.naturalWidth || source.width,
      height: source.naturalHeight || source.height,
    }
  }
  return { width: source.width, height: source.height }
}

/** Erosi 1 px pada masker untuk memangkas sisa latar asli yang menempel di tepi orang. */
function erodeAlpha(alpha: Float32Array, width: number, height: number): Float32Array {
  const output = new Float32Array(alpha.length)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let min = 1
      for (let dy = -1; dy <= 1; dy += 1) {
        const yy = Math.min(height - 1, Math.max(0, y + dy))
        for (let dx = -1; dx <= 1; dx += 1) {
          const xx = Math.min(width - 1, Math.max(0, x + dx))
          const value = alpha[yy * width + xx] ?? 0
          if (value < min) min = value
        }
      }
      output[y * width + x] = min
    }
  }
  return output
}

/** Buang bintik kecil di latar dan tutup lubang kecil di dalam badan orang. */
function cleanComponents(alpha: Float32Array, width: number, height: number): void {
  const total = width * height
  const minArea = Math.max(8, Math.round(total * MIN_COMPONENT_RATIO))
  const visited = new Uint8Array(total)
  const stack = new Int32Array(total)

  const collect = (start: number, foreground: boolean): { members: number[]; border: boolean } => {
    let top = 0
    stack[top++] = start
    visited[start] = 1
    const members: number[] = []
    let border = false
    while (top > 0) {
      const index = stack[--top] ?? 0
      members.push(index)
      const x = index % width
      const y = (index - x) / width
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) border = true
      const neighbours = [
        x > 0 ? index - 1 : -1,
        x < width - 1 ? index + 1 : -1,
        y > 0 ? index - width : -1,
        y < height - 1 ? index + width : -1,
      ]
      for (const neighbour of neighbours) {
        if (neighbour < 0 || visited[neighbour]) continue
        const isForeground = (alpha[neighbour] ?? 0) > 0.5
        if (isForeground !== foreground) continue
        visited[neighbour] = 1
        stack[top++] = neighbour
      }
    }
    return { members, border }
  }

  for (let start = 0; start < total; start += 1) {
    if (visited[start] || (alpha[start] ?? 0) <= 0.5) continue
    const { members } = collect(start, true)
    if (members.length < minArea) {
      for (const index of members) alpha[index] = 0
    }
  }

  visited.fill(0)
  for (let start = 0; start < total; start += 1) {
    if (visited[start] || (alpha[start] ?? 0) > 0.5) continue
    const { members, border } = collect(start, false)
    if (!border && members.length < minArea) {
      for (const index of members) alpha[index] = 1
    }
  }
}

async function composite(
  source: HTMLImageElement | HTMLCanvasElement,
  preset: BackdropPreset,
  maxEdge: number,
): Promise<BackdropResult> {
  const { width: srcW, height: srcH } = sourceSize(source)
  if (srcW === 0 || srcH === 0) throw new Error('Ukuran foto tidak terbaca.')
  const segmenter = await getSegmenter()

  const segScale = Math.min(1, SEGMENT_EDGE / Math.max(srcW, srcH))
  const segCanvas = document.createElement('canvas')
  segCanvas.width = Math.max(1, Math.round(srcW * segScale))
  segCanvas.height = Math.max(1, Math.round(srcH * segScale))
  const segCtx = segCanvas.getContext('2d')
  if (!segCtx) throw new Error('Kanvas tidak tersedia.')
  segCtx.imageSmoothingQuality = 'high'
  segCtx.drawImage(source, 0, 0, segCanvas.width, segCanvas.height)

  const result = segmenter.segment(segCanvas)
  let maskWidth: number
  let maskHeight: number
  let maskValues: Float32Array | Uint8Array
  try {
    const mask = result.confidenceMasks?.[0]
    if (!mask) throw new Error('Masker orang tidak tersedia.')
    maskWidth = mask.width
    maskHeight = mask.height
    maskValues = mask.hasFloat32Array() ? mask.getAsFloat32Array() : mask.getAsUint8Array()
  } finally {
    result.close()
  }

  const total = maskWidth * maskHeight
  const isFloat = maskValues instanceof Float32Array
  const alpha = new Float32Array(total)
  for (let index = 0; index < total; index += 1) {
    const rawValue = maskValues[index] ?? 0
    const raw = isFloat ? rawValue : rawValue / 255
    // Model selfie segmenter: nilai tinggi berarti orang, rendah berarti latar.
    alpha[index] = smoothstep(raw)
  }
  const cleaned = erodeAlpha(alpha, maskWidth, maskHeight)
  cleanComponents(cleaned, maskWidth, maskHeight)

  const maskCanvas = document.createElement('canvas')
  maskCanvas.width = maskWidth
  maskCanvas.height = maskHeight
  const maskCtx = maskCanvas.getContext('2d')
  if (!maskCtx) throw new Error('Kanvas tidak tersedia.')
  const maskImage = maskCtx.createImageData(maskWidth, maskHeight)
  const pixels = maskImage.data
  let personPixels = 0
  for (let index = 0; index < total; index += 1) {
    const value = cleaned[index] ?? 0
    if (value > 0.5) personPixels += 1
    const offset = index * 4
    pixels[offset] = 255
    pixels[offset + 1] = 255
    pixels[offset + 2] = 255
    pixels[offset + 3] = Math.round(value * 255)
  }
  maskCtx.putImageData(maskImage, 0, 0)
  if (personPixels < total * MIN_PERSON_COVERAGE) {
    return { image: source, personDetected: false }
  }

  const scale = Math.min(1, maxEdge / Math.max(srcW, srcH))
  const outW = Math.max(1, Math.round(srcW * scale))
  const outH = Math.max(1, Math.round(srcH * scale))

  const layer = document.createElement('canvas')
  layer.width = outW
  layer.height = outH
  const layerCtx = layer.getContext('2d')
  if (!layerCtx) throw new Error('Kanvas tidak tersedia.')
  layerCtx.imageSmoothingEnabled = true
  layerCtx.imageSmoothingQuality = 'high'
  layerCtx.drawImage(source, 0, 0, outW, outH)
  layerCtx.globalCompositeOperation = 'destination-in'
  if ('filter' in layerCtx) {
    layerCtx.filter = `blur(${Math.max(1, Math.round(outW / 450))}px)`
  }
  layerCtx.drawImage(maskCanvas, 0, 0, outW, outH)
  layerCtx.filter = 'none'
  layerCtx.globalCompositeOperation = 'source-over'

  const output = document.createElement('canvas')
  output.width = outW
  output.height = outH
  const ctx = output.getContext('2d')
  if (!ctx) throw new Error('Kanvas tidak tersedia.')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  preset.draw(ctx, outW, outH)
  ctx.drawImage(layer, 0, 0)
  return { image: output, personDetected: true }
}

const cache = new Map<string, BackdropResult>()
const CACHE_LIMIT = 8

function cacheGet(key: string): BackdropResult | null {
  const hit = cache.get(key)
  if (!hit) return null
  cache.delete(key)
  cache.set(key, hit)
  return hit
}

function cacheSet(key: string, value: BackdropResult): void {
  cache.set(key, value)
  while (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next().value
    if (oldest === undefined) break
    cache.delete(oldest)
  }
}

/**
 * Ganti latar asli foto dengan latar pas foto. Melempar error bila runtime
 * segmentasi gagal dimuat; pemanggil dapat memakai foto asli sebagai cadangan.
 */
export async function applyBackdropToImage(
  source: HTMLImageElement | HTMLCanvasElement,
  backdropId: string,
  maxEdge = 1100,
  cacheKey = '',
): Promise<BackdropResult> {
  const preset = getBackdrop(backdropId)
  if (!preset) return { image: source, personDetected: true }
  const key = `${backdropId}|${maxEdge}|${cacheKey}`
  const cached = cacheGet(key)
  if (cached) return cached
  const result = await composite(source, preset, maxEdge)
  cacheSet(key, result)
  return result
}

export function clearBackdropCache(): void {
  cache.clear()
}
