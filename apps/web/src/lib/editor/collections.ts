import type { LayoutId } from '@barengbooth/shared'

export interface FrameCollection {
  id: string
  label: string
  description: string
  templateId: string
  layoutId: LayoutId
  badge?: 'hot' | 'baru'
}

export const FRAME_COLLECTIONS: FrameCollection[] = [
  {
    id: 'champagne-natal',
    label: 'Champagne White Natal',
    description: 'Putih gading lembut dengan pita satin, mutiara, dan emas champagne.',
    templateId: 'christmas-champagne-white',
    layoutId: 'strip-1x3',
    badge: 'hot',
  },
  {
    id: 'korea',
    label: '4 Potret Korea',
    description: 'Latar abu sejuk dan bingkai putih bersih ala studio Korea.',
    templateId: 'korea-4cut',
    layoutId: 'strip-1x4-wide',
    badge: 'hot',
  },
  {
    id: 'koran',
    label: 'Koran Harian',
    description: 'Halaman depan surat kabar klasik dengan tipografi editorial.',
    templateId: 'koran-harian',
    layoutId: 'strip-1x3',
    badge: 'baru',
  },
  {
    id: 'struk',
    label: 'Struk Photobooth',
    description: 'Desain struk studio lengkap dengan barcode di bagian bawah.',
    templateId: 'struk-studio',
    layoutId: 'strip-1x4',
    badge: 'baru',
  },
  {
    id: 'coquette',
    label: 'Coquette Mutiara',
    description: 'Pink lembut dengan pita satin dan mutiara gading di sudut.',
    templateId: 'coquette-pearl',
    layoutId: 'strip-1x3',
    badge: 'baru',
  },
  {
    id: 'y2k-chrome',
    label: 'Y2K Chrome',
    description: 'Gradasi perak biru Y2K dengan kilau bintang dan font retro.',
    templateId: 'y2k-chrome',
    layoutId: 'grid-2x2',
    badge: 'baru',
  },
  {
    id: 'natal',
    label: 'Photo Booth Natal',
    description: 'Hijau pinus dan emas tipis untuk malam Natal.',
    templateId: 'natal-hangat',
    layoutId: 'strip-1x3',
  },
  {
    id: 'wedding',
    label: 'Ivory Minimalis',
    description: 'Bingkai gading minimalis dengan tulisan skrip elegan.',
    templateId: 'wedding-ivory',
    layoutId: 'polaroid-4x5',
  },
  {
    id: 'wisuda',
    label: 'Photo Booth Wisuda',
    description: 'Biru dongker dan emas untuk hari kelulusan.',
    templateId: 'wisuda-klasik',
    layoutId: 'strip-1x3',
  },
  {
    id: 'vintage',
    label: 'Strip Foto Vintage',
    description: 'Kertas krem sepia dengan bingkai gelap dan lubang rol film.',
    templateId: 'vintage-35mm',
    layoutId: 'strip-1x4',
  },
]
