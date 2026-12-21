import type { FilterId, LayoutId } from '@barengbooth/shared'
import type { TemplateColorToken, TemplateTextDef, TextEffect } from './frameTypes'

export type EditorColorToken = TemplateColorToken
export type EditorFont = 'display' | 'sans' | 'script' | 'retro'

export interface EditorTextItem {
  id: string
  label: string
  value: string
  x: number
  y: number
  width: number
  align: 'left' | 'center' | 'right'
  font: EditorFont
  size: number
  weight: 400 | 500 | 600
  color: EditorColorToken
  uppercase?: boolean
  tracking?: number
  effect?: TextEffect
  effectColor?: EditorColorToken
  rotation?: number
  custom?: boolean
}

export interface EditorStickerItem {
  id: string
  stickerId: string
  /** Pusat stiker relatif terhadap lebar/tinggi kanvas. */
  x: number
  y: number
  /** Ukuran relatif terhadap sisi kanvas terpendek. */
  size: number
  rotation: number
  opacity: number
  /** Data URL untuk stiker hasil unggahan pengguna. */
  src?: string
}

export interface EditorCrop {
  zoom: number
  offsetX: number
  offsetY: number
  flipX?: boolean
  flipY?: boolean
}

export interface EditorDynamicText {
  names: string
  date: string
  room: string
  title: string
}

export interface FilterAdjust {
  brightness: number
  contrast: number
  saturation: number
  temperature: number
  vignette: number
}

export type BackgroundMode = 'template' | 'custom'

export interface EditorDoc {
  layoutId: LayoutId
  backgroundId: string
  customBackground: string | null
  templateId: string | null
  borderId: string | null
  accent: string
  filterId: FilterId
  filterAdjust: FilterAdjust
  textItems: EditorTextItem[]
  stickers: EditorStickerItem[]
  crops: Record<string, EditorCrop>
  dynamic: EditorDynamicText
  /** Menentukan apakah latar mengikuti frame atau pilihan pengguna. */
  backgroundMode?: BackgroundMode
  /** Id latar pas foto untuk mengganti latar asli tiap jepretan; null berarti latar asli. */
  backdropId?: string | null
}

export type EditorSelection = { type: 'sticker'; id: string } | { type: 'text'; id: string }

export interface EditorRenderInput {
  doc: EditorDoc
  /** Data URL per sel layout; null berarti sel kosong. */
  photos: (string | null)[]
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function textItemsFromTemplate(defs: TemplateTextDef[]): EditorTextItem[] {
  return defs.map((def) => ({
    id: def.id,
    label: def.label,
    value: def.value,
    x: def.x,
    y: def.y,
    width: def.width,
    align: def.align,
    font: def.font,
    size: def.size,
    weight: def.weight,
    color: def.color,
    uppercase: def.uppercase,
    tracking: def.tracking,
    effect: def.effect,
    effectColor: def.effectColor,
    rotation: def.rotation,
  }))
}

export function todayLabel(now = new Date()): string {
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ]
  return `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`
}
