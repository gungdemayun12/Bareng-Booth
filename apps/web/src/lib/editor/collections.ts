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
    id: 'natal',
    label: 'Photo Booth Natal',
    description: 'Hijau pinus dan emas tipis untuk malam Natal.',
    templateId: 'natal-hangat',
    layoutId: 'strip-1x3',
    badge: 'hot',
  },
  {
    id: 'lucu',
    label: 'Photo Booth Lucu',
    description: 'Pola titik komik dengan bingkai tebal dan judul mencolok.',
    templateId: 'komik',
    layoutId: 'strip-1x3',
  },
  {
    id: 'korea',
    label: '4 Potret Korea',
    description: 'Latar abu sejuk dan bingkai putih bersih ala studio Korea.',
    templateId: 'korea-4cut',
    layoutId: 'strip-1x4',
    badge: 'hot',
  },
  {
    id: 'wisuda',
    label: 'Photo Booth Wisuda',
    description: 'Biru dongker dan emas untuk hari kelulusan.',
    templateId: 'wisuda-klasik',
    layoutId: 'strip-1x3',
  },
  {
    id: 'pink-glam',
    label: 'Photo Booth Pink Glam',
    description: 'Gradasi pink mengilap dengan bingkai putih dan kilau halus.',
    templateId: 'pink-glam',
    layoutId: 'strip-1x3',
  },
  {
    id: 'story',
    label: 'Strip Foto Story',
    description: 'Gradasi oranye cerah dengan judul sans tegas untuk story.',
    templateId: 'story-pop',
    layoutId: 'strip-1x3',
    badge: 'baru',
  },
  {
    id: 'ulang-tahun',
    label: 'Photo Booth Ulang Tahun',
    description: 'Krem hangat dengan aksen konfeti dan ruang ucapan.',
    templateId: 'ulang-tahun',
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
