import type { LayoutId } from '@barengbooth/shared'

/**
 * Tipe & palet katalog frame. Modul daun tanpa impor katalog agar template,
 * seni, dan render bisa saling memakai tanpa circular import.
 */
export const PALETTE = {
  ink: '#1f1b2d',
  inkSoft: '#5e586f',
  paper: '#fff8f0',
  paperDeep: '#f3e8da',
  surface: '#ffffff',
  coral: '#ff6b5e',
  coralDeep: '#c43a2b',
  coralSoft: '#ffe4df',
  sun: '#ffc857',
  mint: '#57c7a3',
  mintDeep: '#1e7a5e',
  mintSoft: '#dff5ec',
  sky: '#5ba8ff',
  skySoft: '#dcecff',
  lavender: '#b9a5ff',
  pink: '#ff9ec4',
  pinkSoft: '#ffd9e8',
  cream: '#fff1d6',
  brown: '#8a5a3c',
  line: '#e8dccd',
} as const

export type TemplateColorToken =
  | 'ink'
  | 'paper'
  | 'accent'
  | 'sun'
  | 'coral'
  | 'mint'
  | 'sky'
  | 'muted'
  | 'paper-deep'
  | 'white'
  | 'pink'
  | 'lavender'
  | 'brown'
  | 'cream'
  | 'coral-deep'
  | 'mint-deep'

export type TemplateCategory =
  | 'klasik'
  | 'manis'
  | 'ceria'
  | 'segar'
  | 'hangat'
  | 'natal'
  | 'tahun-baru'
  | 'retro'
  | 'gelap'
  | 'y2k'

export const TEMPLATE_CATEGORIES: Array<{ id: TemplateCategory; label: string }> = [
  { id: 'klasik', label: 'Klasik' },
  { id: 'manis', label: 'Manis' },
  { id: 'ceria', label: 'Ceria' },
  { id: 'segar', label: 'Segar' },
  { id: 'hangat', label: 'Hangat' },
  { id: 'natal', label: 'Natal' },
  { id: 'tahun-baru', label: 'Tahun Baru' },
  { id: 'retro', label: 'Retro' },
  { id: 'gelap', label: 'Gelap' },
  { id: 'y2k', label: 'Y2K' },
]

export type PatternKind =
  | 'gingham'
  | 'plaid'
  | 'stripes'
  | 'dots'
  | 'checker'
  | 'hearts'
  | 'clouds'
  | 'stars'
  | 'rainbow'
  | 'rays'
  | 'waves'
  | 'grid'

export interface PatternSpec {
  kind: PatternKind
  base: string
  color: string
  color2?: string
  /** Pengali ukuran motif; 1 = ukuran standar. */
  scale?: number
  angle?: number
}

export type TemplateBackground =
  | { type: 'solid'; color: string }
  | { type: 'gradient'; from: string; to: string; angle?: number }
  | ({ type: 'pattern' } & PatternSpec)

export type DecorationType =
  | 'circle'
  | 'ring'
  | 'rect'
  | 'triangle'
  | 'tape'
  | 'dots'
  | 'stripe'
  | 'star'
  | 'arc'
  | 'heart'
  | 'flower'
  | 'daisy'
  | 'bow'
  | 'butterfly'
  | 'cherry'
  | 'cloud'
  | 'sparkle'
  | 'confetti'
  | 'lace'
  | 'rainbow'
  | 'crown'
  | 'smile'
  | 'note'
  | 'strawberry'
  | 'tree'
  | 'gift'
  | 'snowman'
  | 'snowflake'
  | 'ornament'
  | 'firework'
  | 'pearl'
  | 'barcode'
  | 'pine'
  | 'champagne'
  | 'bear'
  | 'bunny'
  | 'kitty'
  | 'paw'

export interface TemplateDecoration {
  type: DecorationType
  /** Koordinat relatif terhadap lebar/tinggi kanvas (0..1). */
  x: number
  y: number
  /** Bentuk motif memakai sisi terpendek kanvas; pita persegi memakai lebar/tinggi. */
  w: number
  h: number
  rotation?: number
  opacity?: number
  color: TemplateColorToken
  color2?: TemplateColorToken
  layer?: 'back' | 'front'
}

export type TextEffect = 'none' | 'outline' | 'shadow' | 'highlight' | 'sticker'

export interface TemplateTextDef {
  id: string
  label: string
  value: string
  /** Posisi relatif (0..1) sudut kiri-atas blok teks. */
  x: number
  y: number
  /** Lebar relatif terhadap lebar kanvas. */
  width: number
  align: 'left' | 'center' | 'right'
  font: 'display' | 'sans' | 'script' | 'retro'
  /** Ukuran relatif terhadap sisi kanvas terpendek. */
  size: number
  weight: 400 | 500 | 600
  color: TemplateColorToken
  uppercase?: boolean
  tracking?: number
  effect?: TextEffect
  effectColor?: TemplateColorToken
  rotation?: number
}

export type SlotShape = 'rect' | 'arch' | 'circle' | 'heart' | 'polaroid'

export interface SlotNumbersSpec {
  bg: TemplateColorToken
  fg: TemplateColorToken
  shape?: 'circle' | 'pill' | 'square'
}

export interface TemplateSpec {
  id: string
  name: string
  description: string
  category: TemplateCategory
  /** Ditampilkan di tab "Baru". */
  isNew?: boolean
  /** Masuk rekomendasi tab "Untuk Anda". */
  popular?: boolean
  supportedLayouts: LayoutId[] | 'all'
  background: TemplateBackground
  paper: {
    color: string
    radius: number
    shadow?: boolean
    border?: { width: number; color: TemplateColorToken }
  }
  slots: {
    paddingX: number
    paddingTop: number
    paddingBottom: number
    gap: number
    radius: number
    shape?: SlotShape
    frameColor?: string
    /** Kemiringan bergantian tiap sel dalam derajat. */
    tilt?: number
    innerBorder?: { width: number; color: TemplateColorToken }
  }
  slotNumbers?: SlotNumbersSpec
  decorations: TemplateDecoration[]
  texts: TemplateTextDef[]
  accent: string
  accentChoices: string[]
}
