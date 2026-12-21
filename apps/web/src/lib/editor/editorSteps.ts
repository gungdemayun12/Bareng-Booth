import type { LayoutId } from '@barengbooth/shared'
import type { EditorCrop, EditorDoc, EditorDynamicText, FilterAdjust } from './types'

export type EditorTab = 'frame' | 'potongan' | 'latar' | 'filter' | 'teks' | 'stiker' | 'bingkai'

export interface EditorStepMeta {
  id: EditorTab
  label: string
  title: string
  hint: string
}

export const EDITOR_STEPS: EditorStepMeta[] = [
  {
    id: 'frame',
    label: 'Frame',
    title: 'Pilih frame',
    hint: 'Pilih layout kanvas dan frame. Semua frame bisa dipakai di layout apa pun.',
  },
  {
    id: 'potongan',
    label: 'Potongan',
    title: 'Atur potongan foto',
    hint: 'Geser, perbesar, dan balik tiap jepretan supaya wajah pas di dalam slot.',
  },
  {
    id: 'latar',
    label: 'Latar',
    title: 'Pilih latar',
    hint: 'Ganti latar asli orang dengan latar pas foto, pakai latar bawaan frame, atau atur warna, pola, dan gambar sendiri.',
  },
  {
    id: 'filter',
    label: 'Filter',
    title: 'Pilih filter',
    hint: 'Preset warna, kehangatan, dan vignette berlaku untuk semua jepretan sekaligus.',
  },
  {
    id: 'teks',
    label: 'Teks',
    title: 'Atur teks',
    hint: 'Isi nama, judul momen, nama ruang, dan tanggal, lalu hias tiap teks di kanvas.',
  },
  {
    id: 'stiker',
    label: 'Stiker',
    title: 'Tempel stiker',
    hint: 'Ketuk stiker untuk menempelkannya di tengah kanvas, lalu geser sesuai selera.',
  },
  {
    id: 'bingkai',
    label: 'Bingkai',
    title: 'Pilih bingkai',
    hint: 'Bingkai membungkus seluruh kanvas di lapisan paling atas.',
  },
]

export type GuidedStep = 'frame' | 'filter' | 'stiker' | 'video' | 'unduh'

export interface GuidedStepMeta {
  id: GuidedStep
  label: string
  title: string
  hint: string
}

export const GUIDED_STEPS: GuidedStepMeta[] = [
  {
    id: 'frame',
    label: 'Frame',
    title: 'Pilih frame',
    hint: 'Pilih layout dan frame yang paling cocok dengan fotomu.',
  },
  {
    id: 'filter',
    label: 'Filter',
    title: 'Terapkan filter',
    hint: 'Samakan warna semua foto dengan satu preset, lalu haluskan dengan penyesuaian.',
  },
  {
    id: 'stiker',
    label: 'Stiker',
    title: 'Tambah stiker',
    hint: 'Ketuk stiker untuk menempelkannya, lalu geser di kanvas sesuai selera. Teks dan bingkai ada di Alat lainnya.',
  },
  {
    id: 'video',
    label: 'Video',
    title: 'Edit video',
    hint: 'Ubah fotomu menjadi video loop pendek yang siap dibagikan.',
  },
  {
    id: 'unduh',
    label: 'Unduh',
    title: 'Unduh hasil',
    hint: 'Simpan strip lengkap, versi polos, atau video loop pendek.',
  },
]

/** Panel editor untuk langkah terpandu plus empat alat tambahan. */
export const FUN_PANEL_STEPS: EditorStepMeta[] = [
  {
    id: 'frame',
    label: 'Frame',
    title: 'Pilih frame',
    hint: 'Pilih layout dan bingkai yang paling cocok dengan fotomu.',
  },
  {
    id: 'potongan',
    label: 'Potongan',
    title: 'Atur potongan foto',
    hint: 'Geser, perbesar, dan balik tiap jepretan supaya wajah pas di dalam slot.',
  },
  {
    id: 'latar',
    label: 'Latar',
    title: 'Ganti latar',
    hint: 'Pakai latar studio, korden, warna, pola, atau gambar sendiri.',
  },
  {
    id: 'filter',
    label: 'Filter',
    title: 'Terapkan filter',
    hint: 'Preset warna, kehangatan, dan vignette berlaku untuk semua jepretan sekaligus.',
  },
  {
    id: 'teks',
    label: 'Teks',
    title: 'Atur teks',
    hint: 'Isi nama, judul momen, dan tanggal, lalu hias tiap teks di kanvas.',
  },
  {
    id: 'stiker',
    label: 'Stiker',
    title: 'Tambah stiker',
    hint: 'Ketuk stiker untuk menempelkannya di tengah kanvas, lalu geser sesuai selera.',
  },
  {
    id: 'bingkai',
    label: 'Bingkai',
    title: 'Pilih bingkai',
    hint: 'Bingkai membungkus seluruh kanvas di lapisan paling atas.',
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
