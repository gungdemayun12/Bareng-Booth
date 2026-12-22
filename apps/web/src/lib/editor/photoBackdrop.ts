import type { ImageSegmenter } from '@mediapipe/tasks-vision'

export interface BackdropPreset {
  id: string
  name: string
  /** Gradien CSS untuk pratinjau di panel editor. */
  swatch: string
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void
}

export type BackdropState = 'idle' | 'loading' | 'ready' | 'partial' | 'error'

export interface BackdropResult {
  image: HTMLCanvasElement | HTMLImageElement
  personDetected: boolean
}

interface CurtainTint {
  sheen: string
  light: string
  mid: string
  dark: string
  deep: string
}

function curtainSwatch(tint: CurtainTint): string {
  const folds = `repeating-linear-gradient(90deg, ${tint.dark} 0px, ${tint.mid} 7px, ${tint.light} 13px, ${tint.sheen} 16px, ${tint.light} 20px, ${tint.deep} 28px, ${tint.dark} 36px)`
  const shade = `radial-gradient(ellipse at 50% 25%, rgba(255,255,255,0.16) 0%, rgba(0,0,0,0.08) 55%, rgba(0,0,0,0.48) 100%)`
  return `${shade}, ${folds}`
}

/** Korden beludru studio realistis dengan lipatan organik, pencahayaan softbox, dan tekstur halus. */
function drawCurtain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  tint: CurtainTint,
): void {
  // Base fabric fill
  ctx.fillStyle = tint.deep
  ctx.fillRect(0, 0, width, height)

  // Organic non-uniform vertical drapes (varied fold widths so it doesn't look repetitive/cartoon)
  const foldCount = Math.max(9, Math.round((width / height) * 12))
  let cursor = 0
  let seed = 17
  const nextRand = () => {
    seed = (seed * 9301 + 49297) % 233280
    return seed / 233280
  }

  for (let i = 0; i < foldCount; i += 1) {
    const isLast = i === foldCount - 1
    const baseW = width / foldCount
    const foldW = isLast ? width - cursor : baseW * (0.78 + nextRand() * 0.44)
    const x0 = cursor
    const x1 = Math.min(width, cursor + foldW)
    const peak = 0.34 + nextRand() * 0.22
    const grad = ctx.createLinearGradient(x0, 0, x1, 0)
    grad.addColorStop(0, tint.deep)
    grad.addColorStop(0.18, tint.dark)
    grad.addColorStop(peak - 0.1, tint.mid)
    grad.addColorStop(peak, tint.light)
    grad.addColorStop(Math.min(0.82, peak + 0.08), tint.sheen)
    grad.addColorStop(Math.min(0.9, peak + 0.18), tint.mid)
    grad.addColorStop(0.94, tint.dark)
    grad.addColorStop(1, tint.deep)
    ctx.fillStyle = grad
    ctx.fillRect(x0 - 0.5, 0, x1 - x0 + 1, height)
    cursor = x1
  }

  // Subtle vertical velvet weave & softbox falloff
  const maxDim = Math.max(width, height)
  const keyLight = ctx.createRadialGradient(
    width * 0.5,
    height * 0.28,
    maxDim * 0.04,
    width * 0.5,
    height * 0.34,
    maxDim * 0.78,
  )
  keyLight.addColorStop(0, 'rgba(255, 250, 242, 0.22)')
  keyLight.addColorStop(0.45, 'rgba(255, 250, 242, 0.05)')
  keyLight.addColorStop(0.78, 'rgba(8, 6, 14, 0.24)')
  keyLight.addColorStop(1, 'rgba(5, 4, 10, 0.62)')
  ctx.fillStyle = keyLight
  ctx.fillRect(0, 0, width, height)

  // Overhead rail shadow (natural studio ceiling shadow, no cartoon scallop)
  const topShadow = ctx.createLinearGradient(0, 0, 0, height * 0.18)
  topShadow.addColorStop(0, 'rgba(5, 4, 10, 0.55)')
  topShadow.addColorStop(1, 'rgba(5, 4, 10, 0)')
  ctx.fillStyle = topShadow
  ctx.fillRect(0, 0, width, height * 0.18)
}

function drawStudioCyclorama(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  centerColor: string,
  midColor: string,
  edgeColor: string,
): void {
  const maxDim = Math.max(width, height)
  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.36,
    maxDim * 0.05,
    width * 0.5,
    height * 0.42,
    maxDim * 0.78,
  )
  grad.addColorStop(0, centerColor)
  grad.addColorStop(0.55, midColor)
  grad.addColorStop(1, edgeColor)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, width, height)

  // Subtle seamless paper floor horizon
  const floor = ctx.createLinearGradient(0, height * 0.72, 0, height)
  floor.addColorStop(0, 'rgba(0, 0, 0, 0)')
  floor.addColorStop(1, 'rgba(15, 12, 22, 0.22)')
  ctx.fillStyle = floor
  ctx.fillRect(0, height * 0.72, width, height * 0.28)
}

function drawStudioBokeh(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  drawStudioCyclorama(ctx, width, height, '#251e34', '#161221', '#09070f')
  const unit = Math.min(width, height)
  let seed = 42
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280
    return seed / 233280
  }
  const tones = ['rgba(255, 214, 145, ', 'rgba(255, 182, 160, ', 'rgba(195, 220, 255, ']
  for (let i = 0; i < 28; i += 1) {
    const x = rand() * width
    const y = rand() * height * 0.88
    const r = unit * (0.03 + rand() * 0.08)
    const alpha = 0.06 + rand() * 0.14
    const tone = tones[i % tones.length] ?? tones[0]!
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, `${tone}${alpha.toFixed(2)})`)
    g.addColorStop(0.7, `${tone}${(alpha * 0.45).toFixed(2)})`)
    g.addColorStop(1, `${tone}0)`)
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
}

function curtainPreset(id: string, name: string, tint: CurtainTint): BackdropPreset {
  return {
    id,
    name,
    swatch: curtainSwatch(tint),
    draw(ctx, width, height) {
      drawCurtain(ctx, width, height, tint)
    },
  }
}

export const BACKDROP_LIST: BackdropPreset[] = [
  curtainPreset('korden-merah', 'Korden Merah', {
    sheen: '#d64557',
    light: '#a82235',
    mid: '#7a1222',
    dark: '#4a0813',
    deep: '#290409',
  }),
  curtainPreset('korden-biru', 'Korden Biru', {
    sheen: '#4e83d4',
    light: '#2e5ba8',
    mid: '#1b3c78',
    dark: '#0f234a',
    deep: '#071229',
  }),
  curtainPreset('korden-hitam', 'Korden Hitam', {
    sheen: '#5c5c70',
    light: '#3a3a4a',
    mid: '#22222e',
    dark: '#12121a',
    deep: '#08080d',
  }),
  curtainPreset('korden-emas', 'Korden Emas', {
    sheen: '#e0b860',
    light: '#b88b35',
    mid: '#87621d',
    dark: '#573d0e',
    deep: '#302006',
  }),
  curtainPreset('korden-hijau', 'Korden Hijau', {
    sheen: '#3f9c7a',
    light: '#247358',
    mid: '#154d3b',
    dark: '#0b3024',
    deep: '#051a13',
  }),
  curtainPreset('korden-pink', 'Korden Rosé', {
    sheen: '#df7aa0',
    light: '#b85078',
    mid: '#852e52',
    dark: '#521831',
    deep: '#2e0b1b',
  }),
  {
    id: 'studio-putih',
    name: 'Studio Putih',
    swatch: 'radial-gradient(circle at 50% 38%, #ffffff 0%, #ebe9e4 62%, #cfc9c0 100%)',
    draw(ctx, width, height) {
      drawStudioCyclorama(ctx, width, height, '#ffffff', '#efede8', '#d4cec4')
    },
  },
  {
    id: 'studio-abu',
    name: 'Studio Abu',
    swatch: 'radial-gradient(circle at 50% 38%, #a6a9b2 0%, #6d707a 62%, #3f424a 100%)',
    draw(ctx, width, height) {
      drawStudioCyclorama(ctx, width, height, '#a6a9b2', '#6d707a', '#3d4048')
    },
  },
  {
    id: 'studio-krem',
    name: 'Studio Krem',
    swatch: 'radial-gradient(circle at 50% 38%, #f5ece0 0%, #dccab4 62%, #b59d82 100%)',
    draw(ctx, width, height) {
      drawStudioCyclorama(ctx, width, height, '#f5ece0', '#dccab4', '#b59d82')
    },
  },
  {
    id: 'studio-bokeh',
    name: 'Studio Bokeh',
    swatch: 'radial-gradient(circle at 35% 30%, rgba(255,214,145,0.45) 0%, transparent 45%), radial-gradient(circle at 70% 60%, rgba(255,182,160,0.3) 0%, transparent 45%), #161221',
    draw(ctx, width, height) {
      drawStudioBokeh(ctx, width, height)
    },
  },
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
const EDGE_LOW = 0.52
const EDGE_HIGH = 0.88
const MIN_PERSON_COVERAGE = 0.015
const MIN_COMPONENT_RATIO = 0.002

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
  const cleaned = erodeAlpha(erodeAlpha(alpha, maskWidth, maskHeight), maskWidth, maskHeight)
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
    layerCtx.filter = `blur(${Math.max(1, Math.round(outW / 700))}px)`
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
