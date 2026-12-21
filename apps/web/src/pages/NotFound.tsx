import { Link } from 'react-router-dom'
import { ArrowRight, Aperture, DoorOpen, Users } from 'lucide-react'
import { buttonStyles } from '@/components/Button'
import { PageHeader } from '@/components/Section'
import { usePageTitle } from '@/lib/usePageTitle'

const suggestions = [
  {
    to: '/ruang/baru',
    icon: DoorOpen,
    title: 'Buat room baru',
    body: 'Buka bilik foto, atur gaya, lalu bagikan kodenya ke satu orang.',
  },
  {
    to: '/ruang/gabung',
    icon: Users,
    title: 'Gabung dengan kode',
    body: 'Punya kode 6 huruf dari teman? Masukkan di sini dan ikut jepret.',
  },
  {
    to: '/solo',
    icon: Aperture,
    title: 'Coba studio solo',
    body: 'Belum ada teman yang online? Jepret sendiri dulu di studio solo.',
  },
]

export function NotFound() {
  usePageTitle('Halaman tidak ditemukan')

  return (
    <>
      <PageHeader
        eyebrow="404"
        title="Halaman ini tidak ada di album."
        description="Mungkin tautannya salah ketik, atau room yang kamu cari sudah kedaluwarsa. Coba mulai dari beranda, atau langsung buat bilik baru."
      >
        <div className="mt-2 flex flex-wrap gap-3">
          <Link to="/" className={buttonStyles('primary', 'md')}>
            Kembali ke beranda
          </Link>
          <Link to="/ruang/baru" className={buttonStyles('secondary', 'md')}>
            Buat room
          </Link>
        </div>
      </PageHeader>

      <section className="container-page py-10 sm:py-14">
        <div className="grid gap-4 sm:grid-cols-3">
          {suggestions.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="group flex flex-col rounded-lg border border-line bg-surface p-5 shadow-[0_1px_0_rgba(31,27,45,0.05)] transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-sticker focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:hover:translate-y-0"
            >
              <span className="flex items-center justify-between gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-md bg-coral-soft text-coral-deep">
                  <item.icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <ArrowRight
                  className="h-4 w-4 text-ink-soft transition-colors group-hover:text-ink"
                  aria-hidden="true"
                />
              </span>
              <span className="mt-4 text-[16px] font-semibold tracking-tight text-ink">
                {item.title}
              </span>
              <span className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">{item.body}</span>
            </Link>
          ))}
        </div>
      </section>
    </>
  )
}
