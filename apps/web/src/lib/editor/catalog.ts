import type { FilterId } from '@barengbooth/shared'
import { paintPattern, paintSparkle, patternPreviewCss } from './frameArt'
import { PALETTE } from './frameTypes'
import type { PatternSpec } from './frameTypes'
import { TEMPLATE_MAP } from './templates'

/**
 * Katalog prosedural: semua latar, border, stiker, dan template digambar lewat
 * Canvas2D sehingga tidak butuh aset eksternal dan hasil ekspor selalu identik
 * dengan pratinjau.
 */

export { PALETTE }
export * from './frameTypes'
export {
  ACCENT_CHOICES,
  ALL_LAYOUTS,
  TEMPLATES,
  TEMPLATE_COUNT,
  TEMPLATE_MAP,
  getTemplate,
  isTemplateCompatible,
} from './templates'

// ---------------------------------------------------------------------------
// Latar belakang (37 preset)
// ---------------------------------------------------------------------------

export type BackgroundCategory = 'netral' | 'hangat' | 'sejuk' | 'ceria' | 'gelap'

export interface BackgroundDef {
  id: string
  name: string
  category: BackgroundCategory
  /** CSS background untuk swatch di panel. */
  preview: string
  paint: (ctx: CanvasRenderingContext2D, width: number, height: number) => void
}

function solid(color: string) {
  return (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    ctx.fillStyle = color
    ctx.fillRect(0, 0, width, height)
  }
}

function linear(from: string, to: string, angleDeg = 135) {
  return (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    const rad = (angleDeg * Math.PI) / 180
    const cx = width / 2
    const cy = height / 2
    const half = Math.abs(Math.cos(rad)) * (width / 2) + Math.abs(Math.sin(rad)) * (height / 2)
    const gradient = ctx.createLinearGradient(
      cx - Math.cos(rad) * half,
      cy - Math.sin(rad) * half,
      cx + Math.cos(rad) * half,
      cy + Math.sin(rad) * half,
    )
    gradient.addColorStop(0, from)
    gradient.addColorStop(1, to)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)
  }
}

function dots(
  base: string,
  dotColor: string,
  spacing: number,
  radius: number,
): BackgroundDef['paint'] {
  return (ctx, width, height) => {
    ctx.fillStyle = base
    ctx.fillRect(0, 0, width, height)
    ctx.fillStyle = dotColor
    const step = spacing * (Math.min(width, height) / 600)
    const r = radius * (Math.min(width, height) / 600)
    const offset = step / 2
    for (let y = -step; y < height + step; y += step) {
      for (let x = -step; x < width + step; x += step) {
        const shift = Math.round(y / step) % 2 === 0 ? 0 : offset
        ctx.beginPath()
        ctx.arc(x + shift, y, r, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
}

function stripes(
  base: string,
  stripeColor: string,
  stripeWidth: number,
  gap: number,
): BackgroundDef['paint'] {
  return (ctx, width, height) => {
    ctx.fillStyle = base
    ctx.fillRect(0, 0, width, height)
    ctx.save()
    ctx.translate(width / 2, height / 2)
    ctx.rotate(-Math.PI / 4)
    const span = Math.hypot(width, height)
    ctx.fillStyle = stripeColor
    const period = stripeWidth + gap
    for (let x = -span; x < span; x += period) {
      ctx.fillRect(x, -span, stripeWidth, span * 2)
    }
    ctx.restore()
  }
}

function checks(base: string, color: string, cell: number): BackgroundDef['paint'] {
  return (ctx, width, height) => {
    ctx.fillStyle = base
    ctx.fillRect(0, 0, width, height)
    ctx.fillStyle = color
    const size = cell * (Math.min(width, height) / 600)
    for (let y = 0, row = 0; y < height; y += size, row += 1) {
      for (let x = 0, col = 0; x < width; x += size, col += 1) {
        if ((row + col) % 2 === 0) ctx.fillRect(x, y, size, size)
      }
    }
  }
}

function ruledLines(base: string, lineColor: string): BackgroundDef['paint'] {
  return (ctx, width, height) => {
    ctx.fillStyle = base
    ctx.fillRect(0, 0, width, height)
    const spacing = Math.max(14, Math.min(width, height) * 0.035)
    ctx.strokeStyle = lineColor
    ctx.lineWidth = Math.max(1, Math.min(width, height) * 0.003)
    for (let y = spacing; y < height; y += spacing) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
      ctx.stroke()
    }
  }
}

function starry(baseFrom: string, baseTo: string): BackgroundDef['paint'] {
  return (ctx, width, height) => {
    linear(baseFrom, baseTo, 160)(ctx, width, height)
    const unit = Math.min(width, height)
    ctx.fillStyle = '#fff8f0'
    let seed = 7
    const rand = () => {
      seed = (seed * 9301 + 49297) % 233280
      return seed / 233280
    }
    for (let index = 0; index < 70; index += 1) {
      const x = rand() * width
      const y = rand() * height
      const r = 0.6 + rand() * 1.8
      ctx.globalAlpha = 0.35 + rand() * 0.55
      ctx.beginPath()
      ctx.arc(x, y, (r * unit) / 600, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }
}

function patternBackground(
  id: string,
  name: string,
  category: BackgroundCategory,
  spec: PatternSpec,
): BackgroundDef {
  return {
    id,
    name,
    category,
    preview: patternPreviewCss(spec),
    paint: (ctx, width, height) => paintPattern(ctx, width, height, spec),
  }
}

export const BACKGROUNDS: BackgroundDef[] = [
  {
    id: 'original',
    name: 'Krem kertas',
    category: 'netral',
    preview: '#fff8f0',
    paint: solid(PALETTE.paper),
  },
  {
    id: 'putih',
    name: 'Putih bersih',
    category: 'netral',
    preview: '#ffffff',
    paint: solid('#ffffff'),
  },
  {
    id: 'pasir',
    name: 'Pasir hangat',
    category: 'hangat',
    preview: '#f3e8da',
    paint: solid(PALETTE.paperDeep),
  },
  {
    id: 'abu',
    name: 'Abu lembut',
    category: 'netral',
    preview: '#eef0f4',
    paint: solid('#eef0f4'),
  },
  {
    id: 'hitam',
    name: 'Malam tinta',
    category: 'gelap',
    preview: '#1f1b2d',
    paint: solid(PALETTE.ink),
  },
  {
    id: 'coral',
    name: 'Coral ceria',
    category: 'ceria',
    preview: '#ff6b5e',
    paint: solid(PALETTE.coral),
  },
  {
    id: 'coral-muda',
    name: 'Merah muda',
    category: 'ceria',
    preview: '#ffe4df',
    paint: solid(PALETTE.coralSoft),
  },
  {
    id: 'mint',
    name: 'Mint segar',
    category: 'sejuk',
    preview: '#57c7a3',
    paint: solid(PALETTE.mint),
  },
  {
    id: 'mint-muda',
    name: 'Mint lembut',
    category: 'sejuk',
    preview: '#dff5ec',
    paint: solid(PALETTE.mintSoft),
  },
  {
    id: 'mentari',
    name: 'Kuning mentari',
    category: 'ceria',
    preview: '#ffc857',
    paint: solid(PALETTE.sun),
  },
  {
    id: 'biru',
    name: 'Biru langit',
    category: 'sejuk',
    preview: '#5ba8ff',
    paint: solid(PALETTE.sky),
  },
  {
    id: 'biru-muda',
    name: 'Biru awan',
    category: 'sejuk',
    preview: '#dcecff',
    paint: solid(PALETTE.skySoft),
  },
  {
    id: 'senja',
    name: 'Gradasi senja',
    category: 'hangat',
    preview: 'linear-gradient(135deg,#ff6b5e,#ffc857)',
    paint: linear('#ff6b5e', '#ffc857', 135),
  },
  {
    id: 'fajar',
    name: 'Gradasi fajar',
    category: 'sejuk',
    preview: 'linear-gradient(135deg,#5ba8ff,#dff5ec)',
    paint: linear('#5ba8ff', '#dff5ec', 135),
  },
  {
    id: 'hutan',
    name: 'Hijau hutan',
    category: 'sejuk',
    preview: 'linear-gradient(160deg,#1e7a5e,#57c7a3)',
    paint: linear('#1e7a5e', '#57c7a3', 160),
  },
  {
    id: 'malam',
    name: 'Malam berbintang',
    category: 'gelap',
    preview: 'linear-gradient(160deg,#1f1b2d,#3b3557)',
    paint: starry('#1f1b2d', '#3b3557'),
  },
  {
    id: 'stroberi',
    name: 'Susu stroberi',
    category: 'ceria',
    preview: 'linear-gradient(135deg,#fff8f0,#ffe4df)',
    paint: linear('#fff8f0', '#ffe4df', 135),
  },
  {
    id: 'laut',
    name: 'Biru laut',
    category: 'sejuk',
    preview: 'linear-gradient(160deg,#5ba8ff,#2f6fd6)',
    paint: linear('#5ba8ff', '#2f6fd6', 160),
  },
  {
    id: 'polkadot',
    name: 'Polkadot krem',
    category: 'ceria',
    preview: 'radial-gradient(#ff6b5e 18%, transparent 19%) 0 0/14px 14px, #fff8f0',
    paint: dots(PALETTE.paper, '#ffb3aa', 44, 7),
  },
  {
    id: 'garis-mint',
    name: 'Garis mint',
    category: 'ceria',
    preview: 'repeating-linear-gradient(45deg,#dff5ec 0 8px,#fff8f0 8px 20px)',
    paint: stripes(PALETTE.paper, '#c9efe0', 22, 26),
  },
  {
    id: 'kotak-biru',
    name: 'Kotak awan',
    category: 'sejuk',
    preview: 'conic-gradient(#dcecff 25%, #fff8f0 0 50%, #dcecff 0 75%, #fff8f0 0) 0 0/24px 24px',
    paint: checks(PALETTE.paper, '#e4f0ff', 48),
  },
  {
    id: 'kertas-garis',
    name: 'Kertas bergaris',
    category: 'netral',
    preview: 'repeating-linear-gradient(#e8dccd 0 1px, #fff8f0 1px 14px)',
    paint: ruledLines(PALETTE.paper, '#ecdcc9'),
  },
  {
    id: 'bintang-kertas',
    name: 'Kertas bintang',
    category: 'hangat',
    preview: 'radial-gradient(#ffc857 20%, transparent 21%) 0 0/22px 22px, #fff8f0',
    paint: dots(PALETTE.paper, '#ffe0a3', 58, 5),
  },
  {
    id: 'jeruk',
    name: 'Jeruk cerah',
    category: 'hangat',
    preview: 'linear-gradient(135deg,#ffc857,#ff8a3d)',
    paint: linear('#ffc857', '#ff8a3d', 135),
  },
  patternBackground('pola-gingham-coral', 'Gingham coral', 'ceria', {
    kind: 'gingham',
    base: PALETTE.paper,
    color: PALETTE.coral,
    scale: 1.05,
  }),
  patternBackground('pola-gingham-mint', 'Gingham mint', 'sejuk', {
    kind: 'gingham',
    base: '#ffffff',
    color: PALETTE.mint,
    scale: 1.05,
  }),
  patternBackground('pola-gingham-biru', 'Gingham biru', 'sejuk', {
    kind: 'gingham',
    base: '#ffffff',
    color: PALETTE.sky,
    scale: 1.05,
  }),
  patternBackground('pola-gingham-pink', 'Gingham pink', 'ceria', {
    kind: 'gingham',
    base: '#ffffff',
    color: PALETTE.pink,
    scale: 1.05,
  }),
  patternBackground('pola-plaid-krem', 'Plaid krem', 'hangat', {
    kind: 'plaid',
    base: PALETTE.cream,
    color: PALETTE.brown,
    color2: PALETTE.coral,
    scale: 0.95,
  }),
  patternBackground('pola-hati-pink', 'Hati pink', 'ceria', {
    kind: 'hearts',
    base: PALETTE.pinkSoft,
    color: PALETTE.pink,
    color2: '#ffffff',
    scale: 1.1,
  }),
  patternBackground('pola-awan-biru', 'Awan biru', 'sejuk', {
    kind: 'clouds',
    base: '#a9d4ff',
    color: '#ffffff',
    color2: '#e3f3ff',
    scale: 1,
  }),
  patternBackground('pola-bintang-malam', 'Bintang malam', 'gelap', {
    kind: 'stars',
    base: '#17142a',
    color: PALETTE.sun,
    color2: PALETTE.lavender,
    scale: 1,
  }),
  patternBackground('pola-pelangi', 'Pelangi lembut', 'ceria', {
    kind: 'rainbow',
    base: PALETTE.paper,
    color: PALETTE.paper,
    scale: 0.8,
    angle: 0,
  }),
  patternBackground('pola-sinar-mentari', 'Sinar mentari', 'hangat', {
    kind: 'rays',
    base: '#ffe8b5',
    color: PALETTE.sun,
    scale: 1.1,
  }),
  patternBackground('pola-ombak-laut', 'Ombak laut', 'sejuk', {
    kind: 'waves',
    base: '#d6ecff',
    color: '#8fc3ff',
    scale: 1.05,
  }),
  patternBackground('pola-kotak-retro', 'Kotak retro', 'hangat', {
    kind: 'checker',
    base: '#fff3dc',
    color: '#ffd27a',
    scale: 1.15,
  }),
  patternBackground('pola-garis-coral', 'Garis coral', 'ceria', {
    kind: 'stripes',
    base: PALETTE.paper,
    color: '#ffd6cf',
    angle: 45,
    scale: 0.9,
  }),
  {
    id: 'champagne-cream',
    name: 'Champagne Cream',
    category: 'hangat',
    preview: 'linear-gradient(155deg,#faf4ea,#eadbc5)',
    paint: linear('#faf4ea', '#eadbc5', 155),
  },
  {
    id: 'velvet-navy',
    name: 'Velvet Navy',
    category: 'gelap',
    preview: 'linear-gradient(160deg,#121a30,#23335c)',
    paint: linear('#121a30', '#23335c', 160),
  },
  {
    id: 'blush-grad',
    name: 'Blush Lembut',
    category: 'ceria',
    preview: 'linear-gradient(150deg,#fff2f6,#ffd4e3)',
    paint: linear('#fff2f6', '#ffd4e3', 150),
  },
  {
    id: 'sage-mist',
    name: 'Sage Mist',
    category: 'sejuk',
    preview: 'linear-gradient(160deg,#e4ede5,#c8dac9)',
    paint: linear('#e4ede5', '#c8dac9', 160),
  },
  patternBackground('pola-gingham-lavender', 'Gingham lavender', 'sejuk', {
    kind: 'gingham',
    base: '#ffffff',
    color: PALETTE.lavender,
    scale: 1.05,
  }),
  patternBackground('pola-grid-studio', 'Grid studio', 'netral', {
    kind: 'grid',
    base: '#faf8f5',
    color: '#e6dfd5',
    scale: 0.9,
  }),
]

export const BACKGROUND_MAP = Object.fromEntries(
  BACKGROUNDS.map((item) => [item.id, item]),
) as Record<string, BackgroundDef>

export const BACKGROUND_COUNT = BACKGROUNDS.length

export function getBackground(id: string): BackgroundDef {
  const found = BACKGROUND_MAP[id]
  return found ?? (BACKGROUND_MAP.original as BackgroundDef)
}

// ---------------------------------------------------------------------------
// Border (17 overlay)
// ---------------------------------------------------------------------------

export interface BorderDef {
  id: string
  name: string
  description: string
  preview: string
}

export const BORDERS: BorderDef[] = [
  {
    id: 'ink-frame',
    name: 'Bingkai tinta',
    description: 'Garis tegas di tepi',
    preview: '#fff8f0',
  },
  { id: 'double-line', name: 'Garis ganda', description: 'Dua garis tipis', preview: '#fff8f0' },
  { id: 'stitch', name: 'Jahitan', description: 'Garis putus-putus', preview: '#fff8f0' },
  { id: 'film', name: 'Strip film', description: 'Lubang sprocket', preview: '#1f1b2d' },
  { id: 'tape', name: 'Pita sudut', description: 'Selotip di empat sudut', preview: '#fff8f0' },
  { id: 'confetti', name: 'Konfeti', description: 'Serpihan warna di tepi', preview: '#fff8f0' },
  {
    id: 'lace',
    name: 'Renda kertas',
    description: 'Renda bergelombang di tepi atas dan bawah',
    preview: '#fff8f0',
  },
  {
    id: 'hearts',
    name: 'Hati bertebaran',
    description: 'Deretan hati kecil di sekeliling tepi',
    preview: '#ffe4df',
  },
  {
    id: 'polaroid',
    name: 'Bingkai polaroid',
    description: 'Tepi putih tebal ala foto cetak',
    preview: '#ffffff',
  },
  {
    id: 'checkers',
    name: 'Papan kotak',
    description: 'Kotak gelap terang di tepi atas dan bawah',
    preview: 'repeating-conic-gradient(#1f1b2d 0 25%, #fff8f0 0 50%) 0 0/10px 10px',
  },
  {
    id: 'stars',
    name: 'Taburan bintang',
    description: 'Kilau kecil di sekeliling tepi',
    preview: '#fff8f0',
  },
  {
    id: 'rays',
    name: 'Sinar ceria',
    description: 'Sinar segitiga mengarah ke dalam',
    preview: '#ffc857',
  },
  {
    id: 'snow',
    name: 'Salju',
    description: 'Kepingan salju kecil di sekeliling tepi',
    preview: '#eaf4ff',
  },
  {
    id: 'lights',
    name: 'Lampu hias',
    description: 'Rentetan lampu warna di tepi atas',
    preview: '#1f1b2d',
  },
  {
    id: 'candy',
    name: 'Permen tongkat',
    description: 'Garis miring merah putih di tepi atas dan bawah',
    preview: 'repeating-linear-gradient(45deg,#ff6b5e 0 6px,#fff8f0 6px 12px)',
  },
  {
    id: 'ornaments',
    name: 'Bola natal',
    description: 'Bola menggantung rapi di tepi atas',
    preview: '#173a2c',
  },
  {
    id: 'fireworks',
    name: 'Kembang api',
    description: 'Ledakan kecil di sudut atas bingkai',
    preview: '#141027',
  },
  {
    id: 'champagne-gold',
    name: 'Champagne Gold',
    description: 'Garis ganda emas champagne dengan kilau di empat sudut',
    preview: '#f8f2e4',
  },
  {
    id: 'pearl-trim',
    name: 'Mutiara Ivory',
    description: 'Deretan mutiara gading di sekeliling tepi bingkai',
    preview: '#fffaf2',
  },
  {
    id: 'ticket-stub',
    name: 'Tiket Studio',
    description: 'Garis sobekan tiket klasik dengan lekukan di tengah',
    preview: '#fff8f0',
  },
  {
    id: 'studio-mat',
    name: 'Mat Galeri',
    description: 'Bingkai putih tebal ala cetakan foto galeri',
    preview: '#ffffff',
  },
  {
    id: 'holo-chrome',
    name: 'Holo Chrome',
    description: 'Bingkai gradasi metalik perak dan pastel Y2K',
    preview: 'linear-gradient(135deg,#a8d8ff,#f6d1ff,#9be8d8)',
  },
  {
    id: 'velvet-crimson',
    name: 'Beludru Merah Emas',
    description: 'Garis merah marun dengan bingkai emas tipis di dalam',
    preview: '#9e1c2f',
  },
  {
    id: 'pastel-scallop',
    name: 'Renda Pink',
    description: 'Renda bergelombang pink pastel di tepi atas dan bawah',
    preview: '#ffd9e8',
  },
  {
    id: 'silver-corner',
    name: 'Sudut Perak',
    description: 'Siku metalik perak minimalis di empat sudut',
    preview: '#eef2f7',
  },
  {
    id: 'cinema-frame',
    name: 'Layar Sinema',
    description: 'Pita hitam bioskop dengan garis emas tipis di atas dan bawah',
    preview: '#14121b',
  },
]

export const BORDER_MAP = Object.fromEntries(BORDERS.map((item) => [item.id, item])) as Record<
  string,
  BorderDef
>

export const BORDER_COUNT = BORDERS.length

// ---------------------------------------------------------------------------
// Stiker (48 gambar prosedural 100x100)
// ---------------------------------------------------------------------------

export type StickerDraw = (ctx: CanvasRenderingContext2D) => void

export interface StickerDef {
  id: string
  name: string
  category: 'bentuk' | 'wajah' | 'tulisan'
  draw: StickerDraw
}

function starPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  points = 5,
): void {
  ctx.beginPath()
  for (let index = 0; index < points * 2; index += 1) {
    const radius = index % 2 === 0 ? outer : inner
    const angle = (Math.PI / points) * index - Math.PI / 2
    const x = cx + Math.cos(angle) * radius
    const y = cy + Math.sin(angle) * radius
    if (index === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
}

function labelText(ctx: CanvasRenderingContext2D, text: string, size: number, color: string): void {
  ctx.font = `900 ${size}px "Plus Jakarta Sans Variable", "Plus Jakarta Sans", system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(text, 50, 52)
}

function outlineInk(ctx: CanvasRenderingContext2D, width = 3.5): void {
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.lineWidth = width + 3.5
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.stroke()
  ctx.lineWidth = width
  ctx.strokeStyle = PALETTE.ink
  ctx.stroke()
  ctx.restore()
}

const STICKERS: StickerDef[] = [
  {
    id: 'heart',
    name: 'Hati',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.moveTo(50, 86)
      ctx.bezierCurveTo(18, 62, 8, 44, 12, 30)
      ctx.bezierCurveTo(17, 12, 40, 12, 50, 30)
      ctx.bezierCurveTo(60, 12, 83, 12, 88, 30)
      ctx.bezierCurveTo(92, 44, 82, 62, 50, 86)
      ctx.closePath()
      ctx.fillStyle = PALETTE.coral
      ctx.fill()
      outlineInk(ctx)
      ctx.beginPath()
      ctx.arc(32, 32, 6, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(255,255,255,0.75)'
      ctx.fill()
    },
  },
  {
    id: 'smile',
    name: 'Senyum',
    category: 'wajah',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.arc(50, 50, 40, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.sun
      ctx.fill()
      outlineInk(ctx)
      ctx.fillStyle = PALETTE.ink
      ctx.beginPath()
      ctx.arc(36, 42, 5, 0, Math.PI * 2)
      ctx.arc(64, 42, 5, 0, Math.PI * 2)
      ctx.fill()
      ctx.lineWidth = 5
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(50, 52, 20, 0.18 * Math.PI, 0.82 * Math.PI)
      ctx.stroke()
      ctx.fillStyle = 'rgba(255,107,94,0.55)'
      ctx.beginPath()
      ctx.arc(26, 58, 6, 0, Math.PI * 2)
      ctx.arc(74, 58, 6, 0, Math.PI * 2)
      ctx.fill()
    },
  },
  {
    id: 'shades',
    name: 'Kacamata',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.fillStyle = PALETTE.ink
      ctx.beginPath()
      ctx.roundRect(8, 36, 36, 28, 12)
      ctx.roundRect(56, 36, 36, 28, 12)
      ctx.fill()
      ctx.fillRect(42, 42, 16, 6)
      ctx.fillStyle = PALETTE.sky
      ctx.beginPath()
      ctx.roundRect(14, 41, 12, 6, 3)
      ctx.roundRect(62, 41, 12, 6, 3)
      ctx.fill()
    },
  },
  {
    id: 'crown',
    name: 'Mahkota',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.moveTo(14, 76)
      ctx.lineTo(10, 34)
      ctx.lineTo(30, 50)
      ctx.lineTo(50, 22)
      ctx.lineTo(70, 50)
      ctx.lineTo(90, 34)
      ctx.lineTo(86, 76)
      ctx.closePath()
      ctx.fillStyle = PALETTE.sun
      ctx.fill()
      outlineInk(ctx)
      ctx.fillStyle = PALETTE.coral
      ctx.beginPath()
      ctx.arc(50, 62, 5, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = PALETTE.sky
      ctx.beginPath()
      ctx.arc(30, 62, 4, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = PALETTE.mint
      ctx.beginPath()
      ctx.arc(70, 62, 4, 0, Math.PI * 2)
      ctx.fill()
    },
  },
  {
    id: 'flower',
    name: 'Bunga',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.fillStyle = PALETTE.coral
      for (let index = 0; index < 6; index += 1) {
        const angle = (Math.PI / 3) * index
        ctx.beginPath()
        ctx.ellipse(50 + Math.cos(angle) * 22, 50 + Math.sin(angle) * 22, 14, 14, 0, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.beginPath()
      ctx.arc(50, 50, 15, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.sun
      ctx.fill()
      ctx.lineWidth = 3
      ctx.strokeStyle = PALETTE.ink
      ctx.stroke()
    },
  },
  {
    id: 'cloud',
    name: 'Awan',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.arc(32, 58, 18, 0, Math.PI * 2)
      ctx.arc(50, 46, 22, 0, Math.PI * 2)
      ctx.arc(70, 58, 16, 0, Math.PI * 2)
      ctx.roundRect(18, 54, 66, 24, 12)
      ctx.fillStyle = '#ffffff'
      ctx.fill()
      ctx.lineWidth = 4
      ctx.strokeStyle = PALETTE.sky
      ctx.stroke()
    },
  },
  {
    id: 'rainbow',
    name: 'Pelangi',
    category: 'bentuk',
    draw: (ctx) => {
      const colors = [PALETTE.coral, PALETTE.sun, PALETTE.mint, PALETTE.sky]
      ctx.lineWidth = 9
      ctx.lineCap = 'round'
      colors.forEach((color, index) => {
        ctx.strokeStyle = color
        ctx.beginPath()
        ctx.arc(50, 76, 38 - index * 9, Math.PI, 0)
        ctx.stroke()
      })
    },
  },
  {
    id: 'camera',
    name: 'Kamera',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.roundRect(10, 30, 80, 54, 10)
      ctx.fillStyle = PALETTE.coral
      ctx.fill()
      outlineInk(ctx)
      ctx.beginPath()
      ctx.roundRect(32, 20, 26, 14, 4)
      ctx.fill()
      outlineInk(ctx)
      ctx.beginPath()
      ctx.arc(50, 57, 17, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.ink
      ctx.fill()
      ctx.beginPath()
      ctx.arc(50, 57, 9, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.sky
      ctx.fill()
      ctx.beginPath()
      ctx.arc(77, 40, 4, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.sun
      ctx.fill()
    },
  },
  {
    id: 'bolt',
    name: 'Petir',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.moveTo(56, 8)
      ctx.lineTo(24, 54)
      ctx.lineTo(46, 54)
      ctx.lineTo(38, 92)
      ctx.lineTo(78, 42)
      ctx.lineTo(54, 42)
      ctx.closePath()
      ctx.fillStyle = PALETTE.sun
      ctx.fill()
      outlineInk(ctx)
    },
  },
  {
    id: 'moon',
    name: 'Bulan',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.arc(50, 50, 38, 0.25 * Math.PI, 1.75 * Math.PI)
      ctx.arc(68, 44, 30, 1.6 * Math.PI, 0.4 * Math.PI, true)
      ctx.closePath()
      ctx.fillStyle = PALETTE.sun
      ctx.fill()
      outlineInk(ctx)
    },
  },
  {
    id: 'sun',
    name: 'Mentari',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.strokeStyle = PALETTE.sun
      ctx.lineWidth = 7
      ctx.lineCap = 'round'
      for (let index = 0; index < 8; index += 1) {
        const angle = (Math.PI / 4) * index
        ctx.beginPath()
        ctx.moveTo(50 + Math.cos(angle) * 30, 50 + Math.sin(angle) * 30)
        ctx.lineTo(50 + Math.cos(angle) * 44, 50 + Math.sin(angle) * 44)
        ctx.stroke()
      }
      ctx.beginPath()
      ctx.arc(50, 50, 22, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.sun
      ctx.fill()
      outlineInk(ctx)
    },
  },
  {
    id: 'note',
    name: 'Nada',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.fillStyle = PALETTE.sky
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.ellipse(34, 72, 14, 10, -0.3, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.beginPath()
      ctx.ellipse(72, 62, 14, 10, -0.3, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillRect(42, 22, 6, 50)
      ctx.fillRect(80, 14, 6, 48)
      ctx.beginPath()
      ctx.moveTo(42, 24)
      ctx.lineTo(86, 14)
      ctx.lineTo(86, 28)
      ctx.lineTo(42, 38)
      ctx.closePath()
      ctx.fillStyle = PALETTE.sky
      ctx.fill()
      ctx.stroke()
    },
  },
  {
    id: 'bow',
    name: 'Pita',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.fillStyle = PALETTE.coral
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = 4
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(48, 50)
      ctx.bezierCurveTo(30, 22, 8, 26, 12, 48)
      ctx.bezierCurveTo(14, 66, 34, 66, 48, 54)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(52, 50)
      ctx.bezierCurveTo(70, 22, 92, 26, 88, 48)
      ctx.bezierCurveTo(86, 66, 66, 66, 52, 54)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(50, 52, 9, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.mint
      ctx.fill()
      ctx.stroke()
    },
  },
  {
    id: 'coffee',
    name: 'Kopi',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.fillStyle = PALETTE.surface
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = 4
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.roundRect(24, 38, 44, 44, 8)
      ctx.fill()
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(70, 56, 13, -0.5 * Math.PI, 0.5 * Math.PI)
      ctx.stroke()
      ctx.beginPath()
      ctx.ellipse(46, 38, 22, 6, 0, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.paperDeep
      ctx.fill()
      ctx.stroke()
      ctx.strokeStyle = PALETTE.coral
      ctx.lineWidth = 5
      ctx.lineCap = 'round'
      for (const offset of [-8, 6]) {
        ctx.beginPath()
        ctx.moveTo(46 + offset, 26)
        ctx.quadraticCurveTo(40 + offset, 18, 46 + offset, 10)
        ctx.stroke()
      }
    },
  },
  {
    id: 'cat',
    name: 'Kucing',
    category: 'wajah',
    draw: (ctx) => {
      ctx.fillStyle = PALETTE.sun
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = 4
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(22, 44)
      ctx.lineTo(20, 16)
      ctx.lineTo(42, 30)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(78, 44)
      ctx.lineTo(80, 16)
      ctx.lineTo(58, 30)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(50, 54, 30, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.sun
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = PALETTE.ink
      ctx.beginPath()
      ctx.arc(39, 50, 4, 0, Math.PI * 2)
      ctx.arc(61, 50, 4, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = PALETTE.coral
      ctx.beginPath()
      ctx.moveTo(45, 60)
      ctx.lineTo(55, 60)
      ctx.lineTo(50, 67)
      ctx.closePath()
      ctx.fill()
      ctx.lineWidth = 3
      ctx.lineCap = 'round'
      ctx.strokeStyle = PALETTE.ink
      const whiskers: Array<[number, number, number, number]> = [
        [14, 56, 30, 58],
        [14, 66, 30, 64],
        [86, 56, 70, 58],
        [86, 66, 70, 64],
      ]
      for (const [x1, y1, x2, y2] of whiskers) {
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x2, y2)
        ctx.stroke()
      }
    },
  },
  {
    id: 'balloon',
    name: 'Balon',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.ellipse(50, 40, 28, 34, 0, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.coral
      ctx.fill()
      outlineInk(ctx)
      ctx.beginPath()
      ctx.ellipse(40, 28, 7, 11, -0.5, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(255,255,255,0.55)'
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(44, 74)
      ctx.lineTo(56, 74)
      ctx.lineTo(50, 82)
      ctx.closePath()
      ctx.fillStyle = PALETTE.coral
      ctx.fill()
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(50, 82)
      ctx.quadraticCurveTo(38, 90, 54, 96)
      ctx.stroke()
    },
  },
  {
    id: 'bff',
    name: 'Gelembung BFF',
    category: 'tulisan',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.roundRect(8, 18, 84, 54, 22)
      ctx.fillStyle = PALETTE.mint
      ctx.fill()
      outlineInk(ctx)
      ctx.beginPath()
      ctx.moveTo(28, 70)
      ctx.lineTo(24, 90)
      ctx.lineTo(48, 72)
      ctx.closePath()
      ctx.fillStyle = PALETTE.mint
      ctx.fill()
      ctx.stroke()
      labelText(ctx, 'BFF', 30, PALETTE.ink)
    },
  },
  {
    id: 'lol',
    name: 'Ledakan LOL',
    category: 'tulisan',
    draw: (ctx) => {
      starPath(ctx, 50, 50, 44, 32, 12)
      ctx.fillStyle = PALETTE.sun
      ctx.fill()
      outlineInk(ctx)
      labelText(ctx, 'LOL', 24, PALETTE.ink)
    },
  },
  {
    id: 'wow',
    name: 'Ledakan WOW',
    category: 'tulisan',
    draw: (ctx) => {
      starPath(ctx, 50, 50, 44, 34, 10)
      ctx.fillStyle = PALETTE.sky
      ctx.fill()
      outlineInk(ctx)
      labelText(ctx, 'WOW', 21, PALETTE.paper)
    },
  },
  {
    id: 'yay',
    name: 'Tulisan YAY',
    category: 'tulisan',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.roundRect(6, 30, 88, 40, 8)
      ctx.fillStyle = PALETTE.sun
      ctx.fill()
      outlineInk(ctx)
      ctx.beginPath()
      ctx.moveTo(14, 34)
      ctx.lineTo(14, 66)
      ctx.moveTo(86, 34)
      ctx.lineTo(86, 66)
      ctx.lineWidth = 2
      ctx.strokeStyle = 'rgba(31,27,45,0.25)'
      ctx.stroke()
      labelText(ctx, 'YAY', 26, PALETTE.ink)
    },
  },
  {
    id: 'date-tag',
    name: 'Label tanggal',
    category: 'tulisan',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.roundRect(6, 32, 88, 36, 6)
      ctx.fillStyle = PALETTE.paper
      ctx.fill()
      outlineInk(ctx)
      ctx.fillStyle = PALETTE.coral
      ctx.beginPath()
      ctx.arc(20, 50, 5, 0, Math.PI * 2)
      ctx.fill()
      labelText(ctx, '2026', 24, PALETTE.ink)
    },
  },
  {
    id: 'star',
    name: 'Bintang',
    category: 'bentuk',
    draw: (ctx) => {
      starPath(ctx, 50, 52, 40, 18, 5)
      ctx.fillStyle = PALETTE.sun
      ctx.fill()
      outlineInk(ctx)
      ctx.beginPath()
      ctx.arc(40, 42, 4, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(255,255,255,0.7)'
      ctx.fill()
    },
  },
  {
    id: 'sparkle',
    name: 'Kilau',
    category: 'bentuk',
    draw: (ctx) => {
      paintSparkle(ctx, 48, 52, 72, 72, PALETTE.sun)
      paintSparkle(ctx, 80, 20, 26, 26, PALETTE.sun)
      paintSparkle(ctx, 20, 82, 22, 22, '#ffd670')
      ctx.beginPath()
      ctx.arc(48, 52, 8, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(255,255,255,0.55)'
      ctx.fill()
    },
  },
  {
    id: 'daisy',
    name: 'Daisy',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.fillStyle = PALETTE.paper
      for (let index = 0; index < 10; index += 1) {
        const angle = (Math.PI / 5) * index
        ctx.beginPath()
        ctx.ellipse(
          50 + Math.cos(angle) * 26,
          50 + Math.sin(angle) * 26,
          19,
          8,
          angle,
          0,
          Math.PI * 2,
        )
        ctx.fill()
      }
      ctx.beginPath()
      ctx.arc(50, 50, 39, 0, Math.PI * 2)
      ctx.lineWidth = 2
      ctx.strokeStyle = 'rgba(31,27,45,0.22)'
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(50, 50, 15, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.sun
      ctx.fill()
      outlineInk(ctx, 3)
    },
  },
  {
    id: 'butterfly',
    name: 'Kupu-kupu',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = 3
      ctx.lineJoin = 'round'
      for (const side of [-1, 1] as const) {
        ctx.beginPath()
        ctx.ellipse(50 + side * 21, 38, 20, 24, side * 0.5, 0, Math.PI * 2)
        ctx.fillStyle = PALETTE.pink
        ctx.fill()
        ctx.stroke()
        ctx.beginPath()
        ctx.ellipse(50 + side * 15, 66, 13, 16, -side * 0.4, 0, Math.PI * 2)
        ctx.fillStyle = PALETTE.sun
        ctx.fill()
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(50 + side * 22, 36, 5, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(255,255,255,0.75)'
        ctx.fill()
      }
      ctx.beginPath()
      ctx.ellipse(50, 52, 5, 28, 0, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.ink
      ctx.fill()
      ctx.lineWidth = 3
      ctx.lineCap = 'round'
      for (const side of [-1, 1] as const) {
        ctx.beginPath()
        ctx.moveTo(50, 26)
        ctx.quadraticCurveTo(50 + side * 9, 12, 50 + side * 15, 10)
        ctx.stroke()
      }
    },
  },
  {
    id: 'strawberry',
    name: 'Stroberi',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.moveTo(50, 90)
      ctx.bezierCurveTo(18, 70, 14, 38, 30, 30)
      ctx.bezierCurveTo(40, 26, 50, 32, 50, 38)
      ctx.bezierCurveTo(50, 32, 60, 26, 70, 30)
      ctx.bezierCurveTo(86, 38, 82, 70, 50, 90)
      ctx.closePath()
      ctx.fillStyle = PALETTE.coral
      ctx.fill()
      outlineInk(ctx)
      ctx.fillStyle = PALETTE.cream
      for (const [sx, sy] of [
        [34, 48],
        [50, 44],
        [66, 48],
        [42, 60],
        [58, 60],
        [50, 74],
      ] as const) {
        ctx.beginPath()
        ctx.ellipse(sx, sy, 2.4, 3.8, 0.3, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.fillStyle = PALETTE.mint
      for (let index = 0; index < 5; index += 1) {
        const angle = -Math.PI / 2 + (index - 2) * 0.6
        ctx.beginPath()
        ctx.ellipse(
          50 + Math.cos(angle) * 13,
          24 + Math.sin(angle) * 5,
          12,
          5,
          angle,
          0,
          Math.PI * 2,
        )
        ctx.fill()
      }
      outlineInk(ctx, 3)
    },
  },
  {
    id: 'cherry',
    name: 'Ceri',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.lineCap = 'round'
      ctx.strokeStyle = PALETTE.mintDeep
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.moveTo(30, 56)
      ctx.quadraticCurveTo(34, 28, 50, 18)
      ctx.moveTo(70, 54)
      ctx.quadraticCurveTo(70, 30, 50, 18)
      ctx.stroke()
      for (const [cx, cy] of [
        [30, 66],
        [70, 62],
      ] as const) {
        ctx.beginPath()
        ctx.arc(cx, cy, 17, 0, Math.PI * 2)
        ctx.fillStyle = PALETTE.coral
        ctx.fill()
        outlineInk(ctx)
        ctx.beginPath()
        ctx.arc(cx - 5, cy - 5, 4, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(255,255,255,0.7)'
        ctx.fill()
      }
      ctx.beginPath()
      ctx.ellipse(60, 20, 12, 6, -0.5, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.mint
      ctx.fill()
      outlineInk(ctx, 3)
    },
  },
  {
    id: 'ice-cream',
    name: 'Es krim',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.moveTo(30, 52)
      ctx.lineTo(50, 94)
      ctx.lineTo(70, 52)
      ctx.closePath()
      ctx.fillStyle = '#e8b06a'
      ctx.fill()
      outlineInk(ctx)
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(38, 56)
      ctx.lineTo(50, 84)
      ctx.moveTo(62, 56)
      ctx.lineTo(50, 84)
      ctx.stroke()
      ctx.beginPath()
      ctx.ellipse(50, 46, 25, 18, 0, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.pink
      ctx.fill()
      outlineInk(ctx)
      ctx.beginPath()
      ctx.arc(50, 28, 17, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.cream
      ctx.fill()
      outlineInk(ctx)
      ctx.beginPath()
      ctx.arc(50, 12, 7, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.coral
      ctx.fill()
      outlineInk(ctx, 3)
      ctx.strokeStyle = PALETTE.coral
      ctx.lineWidth = 3
      ctx.lineCap = 'round'
      for (const [x1, y1, x2, y2] of [
        [34, 42, 38, 46],
        [58, 40, 62, 44],
        [44, 52, 48, 56],
      ] as const) {
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x2, y2)
        ctx.stroke()
      }
    },
  },
  {
    id: 'donut',
    name: 'Donat',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.arc(50, 52, 34, 0, Math.PI * 2)
      ctx.arc(50, 52, 11, 0, Math.PI * 2, true)
      ctx.fillStyle = '#e8b06a'
      ctx.fill('evenodd')
      outlineInk(ctx)
      ctx.beginPath()
      ctx.arc(50, 50, 31, 0, Math.PI * 2)
      ctx.arc(50, 52, 13, 0, Math.PI * 2, true)
      ctx.fillStyle = PALETTE.pink
      ctx.fill('evenodd')
      ctx.lineWidth = 3
      ctx.lineCap = 'round'
      const sprinkles = [
        ['#ffc857', 34, 34, 40, 32],
        ['#57c7a3', 62, 32, 68, 36],
        ['#5ba8ff', 72, 54, 76, 60],
        ['#ffc857', 24, 56, 28, 62],
        ['#ffffff', 44, 22, 52, 22],
        ['#ffc857', 56, 74, 62, 72],
        ['#ffffff', 38, 74, 42, 70],
      ] as const
      ctx.lineWidth = 3.4
      for (const [color, x1, y1, x2, y2] of sprinkles) {
        ctx.strokeStyle = color
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x2, y2)
        ctx.stroke()
      }
    },
  },
  {
    id: 'lemon',
    name: 'Lemon',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.ellipse(50, 54, 34, 27, -0.2, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.sun
      ctx.fill()
      outlineInk(ctx)
      ctx.beginPath()
      ctx.moveTo(12, 62)
      ctx.quadraticCurveTo(6, 66, 12, 70)
      ctx.closePath()
      ctx.fillStyle = PALETTE.sun
      ctx.fill()
      ctx.beginPath()
      ctx.ellipse(36, 44, 8, 5, -0.4, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(255,255,255,0.6)'
      ctx.fill()
      ctx.beginPath()
      ctx.ellipse(66, 26, 13, 7, -0.5, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.mint
      ctx.fill()
      outlineInk(ctx, 3)
    },
  },
  {
    id: 'bubble-tea',
    name: 'Boba',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.moveTo(28, 30)
      ctx.lineTo(72, 30)
      ctx.lineTo(64, 92)
      ctx.lineTo(36, 92)
      ctx.closePath()
      ctx.fillStyle = PALETTE.cream
      ctx.fill()
      outlineInk(ctx)
      ctx.beginPath()
      ctx.roundRect(22, 24, 56, 10, 5)
      ctx.fillStyle = PALETTE.paper
      ctx.fill()
      outlineInk(ctx)
      ctx.save()
      ctx.translate(58, 22)
      ctx.rotate(0.22)
      ctx.fillStyle = PALETTE.coral
      ctx.fillRect(-5, -18, 10, 32)
      outlineInk(ctx, 3)
      ctx.restore()
      ctx.fillStyle = PALETTE.brown
      for (const [cx, cy] of [
        [40, 82],
        [52, 84],
        [62, 80],
        [46, 72],
        [58, 72],
      ] as const) {
        ctx.beginPath()
        ctx.arc(cx, cy, 5, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.beginPath()
      ctx.moveTo(34, 40)
      ctx.quadraticCurveTo(50, 48, 66, 40)
      ctx.strokeStyle = 'rgba(138,90,60,0.45)'
      ctx.lineWidth = 3
      ctx.stroke()
    },
  },
  {
    id: 'shell',
    name: 'Kerang',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.moveTo(50, 86)
      ctx.bezierCurveTo(14, 74, 10, 30, 30, 28)
      ctx.bezierCurveTo(38, 16, 62, 16, 70, 28)
      ctx.bezierCurveTo(90, 30, 86, 74, 50, 86)
      ctx.closePath()
      ctx.fillStyle = PALETTE.pink
      ctx.fill()
      outlineInk(ctx)
      ctx.lineWidth = 2
      ctx.strokeStyle = 'rgba(31,27,45,0.35)'
      for (const offset of [-18, -6, 6, 18]) {
        ctx.beginPath()
        ctx.moveTo(50, 82)
        ctx.quadraticCurveTo(50 + offset * 0.8, 54, 50 + offset * 1.5, 26)
        ctx.stroke()
      }
      ctx.fillStyle = PALETTE.sun
      ctx.beginPath()
      ctx.arc(50, 86, 6, 0, Math.PI * 2)
      ctx.fill()
    },
  },
  {
    id: 'planet',
    name: 'Planet',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.arc(50, 50, 26, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.sky
      ctx.fill()
      outlineInk(ctx)
      ctx.save()
      ctx.translate(50, 52)
      ctx.rotate(-0.35)
      ctx.beginPath()
      ctx.ellipse(0, 0, 44, 12, 0, 0, Math.PI * 2)
      ctx.strokeStyle = PALETTE.sun
      ctx.lineWidth = 6
      ctx.stroke()
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.ellipse(0, 0, 47, 15, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
      ctx.fillStyle = 'rgba(255,255,255,0.5)'
      ctx.beginPath()
      ctx.arc(40, 40, 5, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(58, 55, 3, 0, Math.PI * 2)
      ctx.fill()
    },
  },
  {
    id: 'cassette',
    name: 'Kaset',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.roundRect(8, 26, 84, 52, 8)
      ctx.fillStyle = PALETTE.paper
      ctx.fill()
      outlineInk(ctx)
      ctx.fillStyle = PALETTE.sun
      ctx.fillRect(18, 34, 64, 18)
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = 3
      ctx.strokeRect(18, 34, 64, 18)
      for (const cx of [34, 66] as const) {
        ctx.beginPath()
        ctx.arc(cx, 62, 9, 0, Math.PI * 2)
        ctx.fillStyle = PALETTE.ink
        ctx.fill()
        ctx.beginPath()
        ctx.arc(cx, 62, 4, 0, Math.PI * 2)
        ctx.fillStyle = PALETTE.paper
        ctx.fill()
      }
      ctx.beginPath()
      ctx.moveTo(44, 62)
      ctx.lineTo(56, 62)
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = 2
      ctx.stroke()
    },
  },
  {
    id: 'gamepad',
    name: 'Stik game',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.roundRect(8, 34, 84, 40, 18)
      ctx.fillStyle = PALETTE.lavender
      ctx.fill()
      outlineInk(ctx)
      ctx.fillStyle = PALETTE.ink
      ctx.fillRect(22, 50, 22, 7)
      ctx.fillRect(29, 43, 8, 22)
      ctx.fillStyle = PALETTE.coral
      ctx.beginPath()
      ctx.arc(64, 48, 6, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = PALETTE.sun
      ctx.beginPath()
      ctx.arc(75, 58, 6, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = PALETTE.mint
      ctx.beginPath()
      ctx.arc(64, 62, 4, 0, Math.PI * 2)
      ctx.fill()
    },
  },
  {
    id: 'tulip',
    name: 'Tulip',
    category: 'bentuk',
    draw: (ctx) => {
      ctx.strokeStyle = PALETTE.mintDeep
      ctx.lineWidth = 5
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(50, 92)
      ctx.lineTo(50, 56)
      ctx.stroke()
      ctx.beginPath()
      ctx.ellipse(64, 76, 14, 6, -0.6, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.mint
      ctx.fill()
      outlineInk(ctx, 3)
      ctx.beginPath()
      ctx.moveTo(28, 28)
      ctx.quadraticCurveTo(28, 12, 40, 20)
      ctx.quadraticCurveTo(50, 8, 60, 20)
      ctx.quadraticCurveTo(72, 12, 72, 28)
      ctx.quadraticCurveTo(72, 54, 50, 62)
      ctx.quadraticCurveTo(28, 54, 28, 28)
      ctx.closePath()
      ctx.fillStyle = PALETTE.coral
      ctx.fill()
      outlineInk(ctx)
      ctx.beginPath()
      ctx.moveTo(50, 58)
      ctx.quadraticCurveTo(50, 38, 50, 22)
      ctx.strokeStyle = 'rgba(31,27,45,0.3)'
      ctx.lineWidth = 3
      ctx.stroke()
    },
  },
  {
    id: 'bunny',
    name: 'Kelinci',
    category: 'wajah',
    draw: (ctx) => {
      for (const side of [-1, 1] as const) {
        ctx.beginPath()
        ctx.ellipse(50 + side * 14, 26, 9, 22, side * 0.12, 0, Math.PI * 2)
        ctx.fillStyle = '#ffffff'
        ctx.fill()
        outlineInk(ctx)
        ctx.beginPath()
        ctx.ellipse(50 + side * 14, 26, 4, 14, side * 0.12, 0, Math.PI * 2)
        ctx.fillStyle = PALETTE.pinkSoft
        ctx.fill()
      }
      ctx.beginPath()
      ctx.arc(50, 60, 27, 0, Math.PI * 2)
      ctx.fillStyle = '#ffffff'
      ctx.fill()
      outlineInk(ctx)
      ctx.fillStyle = PALETTE.ink
      ctx.beginPath()
      ctx.arc(40, 56, 4, 0, Math.PI * 2)
      ctx.arc(60, 56, 4, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = PALETTE.pink
      ctx.beginPath()
      ctx.ellipse(50, 63, 4, 3, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = 3
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(44, 67, 6, 0.1 * Math.PI, 0.9 * Math.PI)
      ctx.arc(56, 67, 6, 0.1 * Math.PI, 0.9 * Math.PI)
      ctx.stroke()
    },
  },
  {
    id: 'bear',
    name: 'Beruang',
    category: 'wajah',
    draw: (ctx) => {
      for (const side of [-1, 1] as const) {
        ctx.beginPath()
        ctx.arc(50 + side * 25, 28, 12, 0, Math.PI * 2)
        ctx.fillStyle = PALETTE.brown
        ctx.fill()
        outlineInk(ctx)
        ctx.beginPath()
        ctx.arc(50 + side * 25, 28, 5, 0, Math.PI * 2)
        ctx.fillStyle = PALETTE.cream
        ctx.fill()
      }
      ctx.beginPath()
      ctx.arc(50, 58, 28, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.brown
      ctx.fill()
      outlineInk(ctx)
      ctx.beginPath()
      ctx.ellipse(50, 68, 15, 11, 0, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.cream
      ctx.fill()
      ctx.fillStyle = PALETTE.ink
      ctx.beginPath()
      ctx.arc(40, 54, 4, 0, Math.PI * 2)
      ctx.arc(60, 54, 4, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.ellipse(50, 63, 5, 4, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = 3
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(50, 67)
      ctx.lineTo(50, 72)
      ctx.moveTo(44, 73)
      ctx.quadraticCurveTo(50, 78, 56, 73)
      ctx.stroke()
    },
  },
  {
    id: 'frog',
    name: 'Katak',
    category: 'wajah',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.ellipse(50, 58, 34, 27, 0, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.mint
      ctx.fill()
      outlineInk(ctx)
      for (const side of [-1, 1] as const) {
        ctx.beginPath()
        ctx.arc(50 + side * 16, 34, 12, 0, Math.PI * 2)
        ctx.fillStyle = PALETTE.mint
        ctx.fill()
        outlineInk(ctx)
        ctx.beginPath()
        ctx.arc(50 + side * 16, 34, 8, 0, Math.PI * 2)
        ctx.fillStyle = '#ffffff'
        ctx.fill()
        ctx.beginPath()
        ctx.arc(50 + side * 16, 35, 4, 0, Math.PI * 2)
        ctx.fillStyle = PALETTE.ink
        ctx.fill()
      }
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = 4
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(50, 56, 16, 0.15 * Math.PI, 0.85 * Math.PI)
      ctx.stroke()
      ctx.fillStyle = 'rgba(255,107,94,0.45)'
      ctx.beginPath()
      ctx.arc(26, 64, 6, 0, Math.PI * 2)
      ctx.arc(74, 64, 6, 0, Math.PI * 2)
      ctx.fill()
    },
  },
  {
    id: 'chick',
    name: 'Anak ayam',
    category: 'wajah',
    draw: (ctx) => {
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = 4
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(50, 26)
      ctx.lineTo(44, 14)
      ctx.moveTo(50, 26)
      ctx.lineTo(56, 14)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(50, 56, 28, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.sun
      ctx.fill()
      outlineInk(ctx)
      ctx.fillStyle = PALETTE.ink
      ctx.beginPath()
      ctx.arc(40, 52, 4, 0, Math.PI * 2)
      ctx.arc(60, 52, 4, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(44, 60)
      ctx.lineTo(56, 60)
      ctx.lineTo(50, 68)
      ctx.closePath()
      ctx.fillStyle = PALETTE.coral
      ctx.fill()
      outlineInk(ctx, 3)
      ctx.fillStyle = 'rgba(255,107,94,0.45)'
      ctx.beginPath()
      ctx.arc(30, 62, 5, 0, Math.PI * 2)
      ctx.arc(70, 62, 5, 0, Math.PI * 2)
      ctx.fill()
    },
  },
  {
    id: 'puppy',
    name: 'Anjing',
    category: 'wajah',
    draw: (ctx) => {
      for (const side of [-1, 1] as const) {
        ctx.beginPath()
        ctx.ellipse(50 + side * 27, 50, 11, 21, side * 0.25, 0, Math.PI * 2)
        ctx.fillStyle = PALETTE.brown
        ctx.fill()
        outlineInk(ctx)
      }
      ctx.beginPath()
      ctx.arc(50, 56, 26, 0, Math.PI * 2)
      ctx.fillStyle = '#e8b06a'
      ctx.fill()
      outlineInk(ctx)
      ctx.beginPath()
      ctx.ellipse(50, 66, 14, 10, 0, 0, Math.PI * 2)
      ctx.fillStyle = PALETTE.cream
      ctx.fill()
      ctx.fillStyle = PALETTE.ink
      ctx.beginPath()
      ctx.arc(40, 52, 4, 0, Math.PI * 2)
      ctx.arc(60, 52, 4, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.ellipse(50, 62, 5, 4, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = 3
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(50, 66)
      ctx.lineTo(50, 70)
      ctx.moveTo(44, 72)
      ctx.quadraticCurveTo(50, 76, 56, 72)
      ctx.stroke()
    },
  },
  {
    id: 'love',
    name: 'Tulisan LOVE',
    category: 'tulisan',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.roundRect(8, 32, 84, 36, 18)
      ctx.fillStyle = PALETTE.paper
      ctx.fill()
      outlineInk(ctx)
      ctx.fillStyle = PALETTE.coral
      ctx.beginPath()
      ctx.arc(20, 42, 6, 0, Math.PI * 2)
      ctx.arc(80, 42, 6, 0, Math.PI * 2)
      ctx.fill()
      labelText(ctx, 'LOVE', 26, PALETTE.coralDeep)
    },
  },
  {
    id: 'kita',
    name: 'Tulisan KITA',
    category: 'tulisan',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.roundRect(8, 30, 84, 40, 20)
      ctx.fillStyle = PALETTE.coral
      ctx.fill()
      outlineInk(ctx)
      labelText(ctx, 'KITA', 28, PALETTE.ink)
    },
  },
  {
    id: 'xoxo',
    name: 'Tulisan XOXO',
    category: 'tulisan',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.roundRect(8, 30, 84, 40, 20)
      ctx.fillStyle = PALETTE.pink
      ctx.fill()
      outlineInk(ctx)
      labelText(ctx, 'XOXO', 26, PALETTE.ink)
    },
  },
  {
    id: 'keren',
    name: 'Ledakan KEREN',
    category: 'tulisan',
    draw: (ctx) => {
      starPath(ctx, 50, 50, 45, 34, 12)
      ctx.fillStyle = PALETTE.sun
      ctx.fill()
      outlineInk(ctx)
      labelText(ctx, 'KEREN', 19, PALETTE.ink)
    },
  },
  {
    id: 'lucu',
    name: 'Gelembung LUCU',
    category: 'tulisan',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.roundRect(8, 18, 84, 54, 24)
      ctx.fillStyle = PALETTE.mint
      ctx.fill()
      outlineInk(ctx)
      ctx.beginPath()
      ctx.moveTo(28, 70)
      ctx.lineTo(24, 90)
      ctx.lineTo(48, 72)
      ctx.closePath()
      ctx.fillStyle = PALETTE.mint
      ctx.fill()
      ctx.stroke()
      labelText(ctx, 'LUCU', 26, PALETTE.ink)
    },
  },
  {
    id: 'yuk',
    name: 'Label YUK',
    category: 'tulisan',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.roundRect(8, 32, 84, 36, 8)
      ctx.fillStyle = PALETTE.sun
      ctx.fill()
      outlineInk(ctx)
      ctx.fillStyle = PALETTE.coral
      ctx.beginPath()
      ctx.arc(21, 50, 5, 0, Math.PI * 2)
      ctx.fill()
      labelText(ctx, 'YUK', 26, PALETTE.ink)
    },
  },
  {
    id: 'seru',
    name: 'Tulisan SERU',
    category: 'tulisan',
    draw: (ctx) => {
      ctx.beginPath()
      ctx.roundRect(8, 30, 84, 40, 12)
      ctx.fillStyle = PALETTE.sky
      ctx.fill()
      outlineInk(ctx)
      labelText(ctx, 'SERU', 26, PALETTE.ink)
    },
  },
]

export const STICKERS_LIST = STICKERS
export const STICKER_MAP = Object.fromEntries(STICKERS.map((item) => [item.id, item])) as Record<
  string,
  StickerDef
>
export const STICKER_COUNT = STICKERS.length

export function getSticker(id: string): StickerDef | null {
  return STICKER_MAP[id] ?? null
}

// ---------------------------------------------------------------------------
// Filter (16 preset)
// ---------------------------------------------------------------------------

export interface FilterPreset {
  id: FilterId
  label: string
  brightness: number
  contrast: number
  saturation: number
  temperature: number
  grayscale: number
  sepia: number
  fade: number
}

export const FILTER_PRESETS: Record<FilterId, FilterPreset> = {
  original: {
    id: 'original',
    label: 'Original',
    brightness: 0,
    contrast: 0,
    saturation: 0,
    temperature: 0,
    grayscale: 0,
    sepia: 0,
    fade: 0,
  },
  warm: {
    id: 'warm',
    label: 'Hangat',
    brightness: 0.03,
    contrast: 0.02,
    saturation: 0.06,
    temperature: 0.13,
    grayscale: 0,
    sepia: 0,
    fade: 0,
  },
  cool: {
    id: 'cool',
    label: 'Sejuk',
    brightness: 0.02,
    contrast: 0.02,
    saturation: 0.03,
    temperature: -0.14,
    grayscale: 0,
    sepia: 0,
    fade: 0,
  },
  bw: {
    id: 'bw',
    label: 'Hitam putih',
    brightness: 0.02,
    contrast: 0.1,
    saturation: 0,
    temperature: 0,
    grayscale: 1,
    sepia: 0,
    fade: 0,
  },
  vintage: {
    id: 'vintage',
    label: 'Vintage',
    brightness: 0.01,
    contrast: -0.05,
    saturation: -0.15,
    temperature: 0.06,
    grayscale: 0,
    sepia: 0.45,
    fade: 0.07,
  },
  soft: {
    id: 'soft',
    label: 'Lembut',
    brightness: 0.06,
    contrast: -0.1,
    saturation: -0.06,
    temperature: 0.02,
    grayscale: 0,
    sepia: 0.05,
    fade: 0.08,
  },
  vivid: {
    id: 'vivid',
    label: 'Vivid',
    brightness: 0.02,
    contrast: 0.12,
    saturation: 0.35,
    temperature: 0,
    grayscale: 0,
    sepia: 0,
    fade: 0,
  },
  golden: {
    id: 'golden',
    label: 'Keemasan',
    brightness: 0.04,
    contrast: 0.04,
    saturation: 0.12,
    temperature: 0.18,
    grayscale: 0,
    sepia: 0.12,
    fade: 0,
  },
  blush: {
    id: 'blush',
    label: 'Merona',
    brightness: 0.05,
    contrast: -0.02,
    saturation: 0.05,
    temperature: 0.08,
    grayscale: 0,
    sepia: 0.04,
    fade: 0.04,
  },
  forest: {
    id: 'forest',
    label: 'Hijau daun',
    brightness: -0.01,
    contrast: 0.06,
    saturation: -0.05,
    temperature: -0.04,
    grayscale: 0,
    sepia: 0.02,
    fade: 0.02,
  },
  ocean: {
    id: 'ocean',
    label: 'Biru laut',
    brightness: 0.02,
    contrast: 0.06,
    saturation: 0.06,
    temperature: -0.18,
    grayscale: 0,
    sepia: 0,
    fade: 0,
  },
  noir: {
    id: 'noir',
    label: 'Noir',
    brightness: -0.02,
    contrast: 0.22,
    saturation: 0,
    temperature: 0,
    grayscale: 1,
    sepia: 0,
    fade: 0,
  },
  retro: {
    id: 'retro',
    label: 'Retro',
    brightness: 0.02,
    contrast: -0.03,
    saturation: -0.08,
    temperature: 0.1,
    grayscale: 0,
    sepia: 0.32,
    fade: 0.1,
  },
  dreamy: {
    id: 'dreamy',
    label: 'Mimpi',
    brightness: 0.08,
    contrast: -0.08,
    saturation: -0.04,
    temperature: 0.04,
    grayscale: 0,
    sepia: 0.06,
    fade: 0.12,
  },
  pop: {
    id: 'pop',
    label: 'Pop',
    brightness: 0.03,
    contrast: 0.16,
    saturation: 0.45,
    temperature: 0.02,
    grayscale: 0,
    sepia: 0,
    fade: 0,
  },
  pastel: {
    id: 'pastel',
    label: 'Pastel',
    brightness: 0.1,
    contrast: -0.12,
    saturation: -0.1,
    temperature: 0.02,
    grayscale: 0,
    sepia: 0.04,
    fade: 0.16,
  },
}

export const FILTER_LIST = Object.values(FILTER_PRESETS)
export const FILTER_COUNT = FILTER_LIST.length

/** Perkiraan CSS filter untuk thumbnail di panel (hasil akhir tetap dihitung di kanvas). */
export function filterCss(id: FilterId): string {
  const preset = FILTER_PRESETS[id]
  const brightness = Math.max(0, 1 + preset.brightness)
  const contrast = Math.max(0, 1 + preset.contrast)
  const saturation = Math.max(0, 1 + preset.saturation)
  const sepia = Math.min(1, preset.sepia + Math.max(0, preset.temperature) * 0.4)
  return `brightness(${brightness}) contrast(${contrast}) saturate(${saturation}) grayscale(${preset.grayscale}) sepia(${sepia})`
}

export function isLikelyBackgroundId(value: string): boolean {
  return value in BACKGROUND_MAP
}

export function isLikelyTemplateId(value: string): boolean {
  return value in TEMPLATE_MAP
}
