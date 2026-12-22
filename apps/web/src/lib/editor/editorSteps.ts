import {
  Crop,
  Frame,
  Image as ImageIcon,
  LayoutGrid,
  SlidersHorizontal,
  SmilePlus,
  Type,
  type LucideIcon,
} from 'lucide-react'
import type { LayoutId } from '@barengbooth/shared'
import type { EditorCrop, EditorDoc, EditorDynamicText, FilterAdjust } from './types'

export type EditorTab = 'frame' | 'potongan' | 'latar' | 'filter' | 'teks' | 'stiker' | 'bingkai'

export interface EditorStepMeta {
  id: EditorTab
  label: string
  title: string
  hint: string
  icon: LucideIcon
}

export const EDITOR_STEPS: EditorStepMeta[] = [
  {
    id: 'frame',
    label: 'Frame',
    title: 'Pilih frame',
    hint: 'Pilih layout kanvas dan frame. Semua frame bisa dipakai di layout apa pun.',
    icon: LayoutGrid,
  },
  {
    id: 'potongan',
    label: 'Potongan',
    title: 'Atur potongan foto',
    hint: 'Geser, perbesar, dan balik tiap jepretan supaya wajah pas di dalam slot.',
    icon: Crop,
  },
  {
    id: 'latar',
    label: 'Latar',
    title: 'Pilih latar',
    hint: 'Ganti latar asli orang dengan latar pas foto, pakai latar bawaan frame, atau atur warna, pola, dan gambar sendiri.',
    icon: ImageIcon,
  },
  {
    id: 'filter',
    label: 'Filter',
    title: 'Pilih filter',
    hint: 'Preset warna, kehangatan, dan vignette berlaku untuk semua jepretan sekaligus.',
    icon: SlidersHorizontal,
  },
  {
    id: 'teks',
    label: 'Teks',
    title: 'Atur teks',
    hint: 'Isi nama, judul momen, nama ruang, dan tanggal, lalu hias tiap teks di kanvas.',
    icon: Type,
  },
  {
    id: 'stiker',
    label: 'Stiker',
    title: 'Tempel stiker',
    hint: 'Ketuk stiker untuk menempelkannya di tengah kanvas, lalu geser sesuai selera.',
    icon: SmilePlus,
  },
  {
    id: 'bingkai',
    label: 'Bingkai',
    title: 'Pilih bingkai',
    hint: 'Bingkai membungkus seluruh kanvas di lapisan paling atas.',
    icon: Frame,
  },
]

export interface EditorActions {
  setLayout: (layoutId: LayoutId) => void
  chooseTemplate: (templateId: string | null) => void
  setAccent: (color: string) => void
  setBackground: (backgroundId: string) => void
  setBackdrop: (backdropId: string | null) => void
  uploadBackground: (file: File) => void
  clearCustomBackground: () => void
  useTemplateBackground: () => void
  setBorder: (borderId: string | null) => void
  setFilter: (filterId: EditorDoc['filterId']) => void
  setFilterAdjust: (key: keyof FilterAdjust, value: number) => void
  resetFilterAdjust: () => void
  setCrop: (index: number, patch: Partial<EditorCrop>, key: string) => void
  resetCrop: (index: number) => void
  updateDynamic: (key: keyof EditorDynamicText, value: string) => void
  updateText: (id: string, patch: Partial<EditorDoc['textItems'][number]>, key?: string) => void
  addText: () => void
  removeText: (id: string) => void
  addSticker: (stickerId: string) => void
  uploadCustomSticker: (file: File) => void
  updateSticker: (id: string, patch: Partial<EditorDoc['stickers'][number]>, key?: string) => void
  duplicateSticker: (id: string) => void
  removeSticker: (id: string) => void
}
