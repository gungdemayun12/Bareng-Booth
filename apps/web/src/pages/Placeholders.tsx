import { Link } from 'react-router-dom'
import { ArrowRight, LayoutGrid, Link2, Ticket, UserRound } from 'lucide-react'
import { buttonStyles } from '@/components/Button'
import { Card, PageHeader } from '@/components/Section'
import { usePageTitle } from '@/lib/usePageTitle'
import type { ReactNode } from 'react'

function PlaceholderShell({
  eyebrow,
  title,
  children,
  icon: Icon,
}: {
  eyebrow: string
  title: string
  children: ReactNode
  icon: typeof Ticket
}) {
  return (
    <>
      <PageHeader eyebrow={eyebrow} title={title} />
      <div className="container-page py-10 sm:py-14">
        <div className="mx-auto max-w-2xl">
          <Card>
            <span className="flex h-11 w-11 items-center justify-center rounded-md bg-coral-soft text-coral-deep">
              <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="mt-4 flex flex-col gap-4">{children}</div>
          </Card>
        </div>
      </div>
    </>
  )
}

/** `/undangan/:token` : validasi token undangan menyusul di Fase 4 (butuh login + teman). */
export function InvitePlaceholder() {
  usePageTitle('Undangan room')
  return (
    <PlaceholderShell eyebrow="Undangan" title="Undangan room belum aktif." icon={Ticket}>
      <p className="max-w-[52ch] text-[15px] leading-relaxed text-ink-soft">
        Undangan lewat akun teman akan tersedia setelah login dan fitur teman aktif. Untuk sekarang,
        bagikan kode room saja: siapa pun yang punya kodenya bisa langsung ikut.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link to="/ruang/gabung" className={buttonStyles('primary', 'md')}>
          Gabung dengan kode
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <Link to="/" className={buttonStyles('ghost', 'md')}>
          Kembali ke beranda
        </Link>
      </div>
    </PlaceholderShell>
  )
}

/** `/g/:slug` : halaman berbagi publik untuk hasil galeri (Fase 5, T5.11). */
export function SharePlaceholder() {
  usePageTitle('Hasil berbagi')
  return (
    <PlaceholderShell eyebrow="Tautan berbagi" title="Halaman ini belum bisa dibuka." icon={Link2}>
      <p className="max-w-[52ch] text-[15px] leading-relaxed text-ink-soft">
        Tautan berbagi hanya terbit setelah pemiliknya menyimpan hasil ke galeri dan memilih untuk
        membagikannya. Tautan yang sudah dicabut atau kedaluwarsa juga akan menampilkan pesan ini.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link to="/solo" className={buttonStyles('primary', 'md')}>
          Bikin hasil baru
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <Link to="/" className={buttonStyles('ghost', 'md')}>
          Ke beranda
        </Link>
      </div>
    </PlaceholderShell>
  )
}

/** `/admin` : panel katalog & moderasi (Fase 5). */
export function AdminPlaceholder() {
  usePageTitle('Admin katalog')
  return (
    <PlaceholderShell eyebrow="Khusus admin" title="Panel admin sedang disiapkan." icon={UserRound}>
      <p className="max-w-[52ch] text-[15px] leading-relaxed text-ink-soft">
        Halaman ini nanti dipakai untuk mengelola template, border, latar, dan stiker serta meninjau
        laporan konten. Akses dibatasi untuk akun dengan peran admin.
      </p>
      <div className="flex items-start gap-3 rounded-md border border-dashed border-line bg-paper-deep/40 p-4">
        <LayoutGrid
          className="mt-0.5 h-4 w-4 shrink-0 text-ink-soft"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <p className="text-[13px] leading-relaxed text-ink-soft">
          Belum ada akses admin yang dibuat. Perubahan katalog untuk sementara dilakukan langsung
          oleh pengembang aplikasi.
        </p>
      </div>
    </PlaceholderShell>
  )
}
