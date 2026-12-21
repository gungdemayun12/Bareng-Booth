import { Link } from 'react-router-dom'
import { ArrowRight, CalendarClock, Images, Lock, UserRound } from 'lucide-react'
import { LIMITS } from '@barengbooth/shared'
import { buttonStyles } from '@/components/Button'
import { FramePreview } from '@/components/editor/FramePreview'
import { Card, PageHeader } from '@/components/Section'
import { FRAME_COLLECTIONS } from '@/lib/editor/collections'
import { usePageTitle } from '@/lib/usePageTitle'

const planned = [
  {
    icon: UserRound,
    title: 'Masuk dengan Google',
    body: 'Satu klik, tanpa password baru. Cukup pakai akun Google yang sudah ada di perangkatmu.',
  },
  {
    icon: Images,
    title: 'Galeri pribadi',
    body: `Semua strip tersimpan rapi selama ${LIMITS.USER_GALLERY_RETENTION_DAYS} hari, lengkap dengan tautan berbagi yang bisa dicabut.`,
  },
  {
    icon: Lock,
    title: 'Kontrol akses',
    body: 'Foto privat hanya bisa dibuka pemiliknya. Tautan unlisted memakai slug acak, bukan nomor urut.',
  },
  {
    icon: CalendarClock,
    title: 'Riwayat room',
    body: 'Lihat kembali room yang pernah kamu buat dan siapa saja yang ikut di dalamnya.',
  },
]

const galleryPreview = FRAME_COLLECTIONS.slice(0, 4)

export function AppPlaceholder() {
  usePageTitle('Akun & galeri')

  return (
    <>
      <PageHeader
        eyebrow="Fase berikutnya"
        title="Akun dan galeri sedang disiapkan."
        description="Versi ini sudah bisa membuat room, mengatur sesi, dan menjepret foto solo. Login Google dan galeri permanen masuk tahap berikutnya, setelah alur tamu terbukti stabil."
      />

      <div className="container-page grid gap-10 py-10 sm:py-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap gap-3">
            <span
              aria-disabled="true"
              className="inline-flex h-11 cursor-not-allowed items-center gap-2 rounded-sm border border-line bg-surface/70 px-5 text-sm font-semibold text-ink-soft opacity-70"
            >
              <UserRound className="h-4 w-4" aria-hidden="true" />
              Masuk dengan Google (segera)
            </span>
            <Link to="/solo" className={buttonStyles('secondary', 'md')}>
              Coba studio solo
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <ul className="grid gap-4 sm:grid-cols-2">
            {planned.map((item) => (
              <li key={item.title} className="rounded-lg border border-line bg-surface p-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-md bg-coral-soft text-coral-deep">
                  <item.icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <h2 className="mt-3 text-[16px] tracking-tight">{item.title}</h2>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">{item.body}</p>
              </li>
            ))}
          </ul>

          <p className="text-[13px] leading-relaxed text-ink-soft">
            Sementara ini hasil foto diunduh langsung ke perangkatmu dan tidak tersimpan di riwayat
            akun.
          </p>
        </div>

        <aside aria-label="Pratinjau galeri" className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <Card className="bg-paper-deep/40 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3 px-1">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-soft">
                  Pratinjau
                </p>
                <p className="mt-0.5 font-display text-lg font-semibold">Galeri milikmu</p>
              </div>
              <span className="shrink-0 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink-soft">
                Segera
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              {galleryPreview.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col rounded-lg border border-line bg-surface p-2.5"
                >
                  <span className="flex h-44 items-center justify-center overflow-hidden rounded-md bg-paper-deep/60 p-2 sm:h-52">
                    <FramePreview
                      templateId={item.templateId}
                      layoutId={item.layoutId}
                      maxEdge={340}
                    />
                  </span>
                  <span aria-hidden="true" className="mt-2.5 h-2 w-3/4 rounded-full bg-ink/10" />
                  <span aria-hidden="true" className="mt-1.5 h-2 w-1/2 rounded-full bg-ink/5" />
                </div>
              ))}
            </div>

            <p className="mt-4 px-1 text-[12px] leading-relaxed text-ink-soft">
              Contoh tampilan galeri nanti, memakai frame dan foto contoh.
            </p>
          </Card>
        </aside>
      </div>
    </>
  )
}
