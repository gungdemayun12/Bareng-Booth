import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Camera, Check, Users } from 'lucide-react'
import { buttonStyles } from '@/components/Button'
import { NotFound } from './NotFound'

interface ThemeLandingInfo {
  slug: string
  badge: string
  title: string
  description: string
  highlights: string[]
}

const THEMES: Record<string, ThemeLandingInfo> = {
  'ulang-tahun': {
    slug: 'ulang-tahun',
    badge: 'Tema Ulang Tahun',
    title: 'Frame Photobooth Ulang Tahun Online Gratis',
    description:
      'Rayakan ulang tahun sahabat atau pasangan meski terpisah jarak. Pilih frame kue ulang tahun, confetti, dan stiker lucu tanpa watermark.',
    highlights: [
      'Frame khusus pesta & ulang tahun siap pakai',
      'Bisa foto solo atau berdua lewat kode room 6 huruf',
      'Hasil strip PNG/JPG & cetak 4R langsung dari browser',
    ],
  },
  ldr: {
    slug: 'ldr',
    badge: 'Tema LDR & Pasangan',
    title: 'Photobooth Online untuk Pasangan LDR',
    description:
      'Foto strip berdua dari kota yang berbeda dengan live camera preview real-time, countdown tersinkron, dan frame romantis.',
    highlights: [
      'Pratinjau kamera berdua secara real-time sebelum jepret',
      'Komposisi pisah kiri-kanan maupun satu frame bersama',
      'Simpan otomatis ke Galeri Akun atau unduh langsung',
    ],
  },
  wisuda: {
    slug: 'wisuda',
    badge: 'Tema Wisuda & Kelulusan',
    title: 'Frame Photobooth Wisuda Online',
    description:
      'Abadikan momen kelulusan bersama teman atau keluarga dengan frame elegan, filter film hangat, dan cetak ukuran 4R siap print.',
    highlights: [
      'Tersedia ukuran cetak 2x6 inci & 4R siap print',
      'Filter foto studio & latar tirai virtual',
      'Gratis tanpa install aplikasi tambahan',
    ],
  },
  'natal-tahun-baru': {
    slug: 'natal-tahun-baru',
    badge: 'Tema Natal & Tahun Baru',
    title: 'Frame Photobooth Natal & Tahun Baru',
    description:
      'Buat kartu ucapan strip bernuansa festive Natal dan Tahun Baru bersama orang terdekat dari rumah masing-masing.',
    highlights: [
      'Koleksi frame musiman Natal, kembang api, dan winter',
      'Bisa bagikan langsung ke WhatsApp atau Instagram',
      'Tersedia mode Live Photo video pendek di balik layar',
    ],
  },
}

export function ThemeLanding() {
  const { slug } = useParams<{ slug: string }>()
  const theme = slug ? THEMES[slug] : undefined

  useEffect(() => {
    if (!theme) return
    document.title = `${theme.title} | BarengBooth`
  }, [theme])

  if (!theme) return <NotFound />

  return (
    <section className="container-page py-12 sm:py-16">
      <div className="mx-auto max-w-3xl rounded-lg border-2 border-ink bg-surface p-6 shadow-sticker sm:p-10">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-coral-deep">
          {theme.badge}
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold leading-tight text-ink sm:text-4xl">
          {theme.title}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-ink-soft">{theme.description}</p>

        <ul className="mt-6 space-y-2.5 text-sm text-ink">
          {theme.highlights.map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              <Check
                size={16}
                strokeWidth={2}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-mint-deep"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/ruang/baru" className={buttonStyles('primary', 'md')}>
            <Users size={18} strokeWidth={1.5} aria-hidden="true" />
            Buat Room Berdua
          </Link>
          <Link to="/solo" className={buttonStyles('secondary', 'md')}>
            <Camera size={18} strokeWidth={1.5} aria-hidden="true" />
            Coba Studio Solo
          </Link>
        </div>
      </div>
    </section>
  )
}
