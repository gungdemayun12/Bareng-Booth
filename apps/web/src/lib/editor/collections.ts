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
    id: 'opsi-foto-gelap',
    label: 'Opsi Foto Gelap',
    description: 'Bingkai gelap dengan aksen limau dan label kamera analog.',
    templateId: 'opsi-foto-gelap',
    layoutId: 'strip-1x5',
    badge: 'baru',
  },
  {
    id: 'modern-studio',
    label: 'Modern Studio',
    description: 'Putih bersih dengan garis pink tegas dan ruang nama ala majalah mode.',
    templateId: 'modern-studio',
    layoutId: 'strip-1x5',
    badge: 'baru',
  },
  {
    id: 'manis-bubble',
    label: 'Manis Bubble',
    description: 'Ungu muda dan pink lembut dengan gelembung serta sudut membulat.',
    templateId: 'manis-bubble',
    layoutId: 'strip-1x4',
    badge: 'baru',
  },
  {
    id: 'koran-foto',
    label: 'Koran Foto',
    description: 'Gaya koran cetak dengan kepala berita besar dan garis editorial.',
    templateId: 'koran-foto',
    layoutId: 'strip-1x4',
    badge: 'hot',
  },
  {
    id: 'kamera-hitam',
    label: 'Kamera Hitam',
    description: 'Bingkai gelap modern dengan aksen hijau limau dan label kamera.',
    templateId: 'kamera-hitam',
    layoutId: 'strip-1x4',
    badge: 'hot',
  },
  {
    id: 'tutul-lucu',
    label: 'Tutul Lucu',
    description: 'Pola tutul hangat dengan hati kecil dan bunga yang ceria.',
    templateId: 'tutul-lucu',
    layoutId: 'strip-1x3',
  },
  {
    id: 'album-malam',
    label: 'Album Malam',
    description: 'Biru malam berbintang dengan bingkai lembut dan aksen keemasan.',
    templateId: 'album-malam',
    layoutId: 'grid-2x2',
    badge: 'baru',
  },
  {
    id: 'kabar-kilat',
    label: 'Kabar Kilat',
    description: 'Pita berita merah muda di atas kertas gelap dengan judul tegas.',
    templateId: 'kabar-kilat',
    layoutId: 'strip-1x3',
    badge: 'baru',
  },
  {
    id: 'fotofiti',
    label: 'Fotofiti',
    description: 'Kertas krem hangat dengan selotip sudut dan nuansa album lama.',
    templateId: 'fotofiti',
    layoutId: 'strip-1x3',
  },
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
