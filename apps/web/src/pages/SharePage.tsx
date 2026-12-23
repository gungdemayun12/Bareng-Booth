import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Check, Copy, Download, Link2, Share2, TriangleAlert } from 'lucide-react'
import type { ShareDetailResponse } from '@barengbooth/shared'
import { ApiClientError, getShareDetail } from '@/lib/api'
import { Button, buttonStyles } from '@/components/Button'
import { Card, PageHeader } from '@/components/Section'
import { usePageTitle } from '@/lib/usePageTitle'

function formatDate(ms: number): string {
  return new Date(ms).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export function SharePage() {
  const { slug = '' } = useParams<{ slug: string }>()
  const [detail, setDetail] = useState<ShareDetailResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  usePageTitle(detail ? detail.title : 'Hasil berbagi')

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(null)
    void getShareDetail(slug)
      .then((data) => {
        if (alive) setDetail(data)
      })
      .catch((caught) => {
        if (!alive) return
        setError(
          caught instanceof ApiClientError && caught.code === 'NOT_FOUND'
            ? 'Tautan berbagi ini tidak ditemukan, sudah dicabut, atau kedaluwarsa.'
            : caught instanceof Error
              ? caught.message
              : 'Gagal memuat tautan berbagi.',
        )
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [slug])

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setError(`Salin tautan manual: ${window.location.href}`)
    }
  }

  const nativeShare = async () => {
    if (!detail) return
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: detail.title, url: window.location.href })
      } catch {
        // Pengguna membatalkan dialog bagikan.
      }
      return
    }
    void copyLink()
  }

  if (loading) {
    return (
      <PageHeader
        eyebrow="Tautan berbagi"
        title="Memuat hasil foto..."
        description="Sebentar, kami sedang membuka tautannya."
      />
    )
  }

  if (error || !detail) {
    return (
      <>
        <PageHeader
          eyebrow="Tautan berbagi"
          title="Halaman ini belum bisa dibuka."
          description="Tautan berbagi hanya terbit setelah pemiliknya memilih membagikan hasil dari galeri."
        />
        <div className="container-page py-10 sm:py-14">
          <div className="mx-auto max-w-2xl">
            <Card>
              <span className="flex h-11 w-11 items-center justify-center rounded-md bg-coral-soft text-coral-deep">
                <TriangleAlert className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
                {error ?? 'Tautan tidak ditemukan.'}
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link to="/solo" className={buttonStyles('primary', 'md')}>
                  <Link2 className="h-4 w-4" aria-hidden="true" />
                  Bikin hasil baru
                </Link>
                <Link to="/" className={buttonStyles('ghost', 'md')}>
                  Ke beranda
                </Link>
              </div>
            </Card>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader
        eyebrow="Tautan berbagi"
        title={detail.title}
        description={`${
          detail.ownerName ? `Dibagikan oleh ${detail.ownerName} · ` : ''
        }Disimpan ${formatDate(detail.createdAt)}`}
      />

      <div className="container-page grid gap-8 py-8 sm:py-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
        <Card className="bg-paper-deep/40 p-4 sm:p-5">
          <div className="flex items-center justify-center rounded-md bg-surface p-3 shadow-sm">
            <img
              src={detail.fileUrl}
              alt={detail.title}
              width={detail.width ?? undefined}
              height={detail.height ?? undefined}
              className="max-h-[70vh] w-auto rounded-sm object-contain"
            />
          </div>
        </Card>

        <aside className="flex flex-col gap-4">
          <Card>
            <h2 className="text-lg font-semibold tracking-tight text-ink">Simpan hasilnya</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
              Unduh foto, atau sebarkan tautan ini ke teman dan keluarga.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <a href={detail.downloadUrl} className={buttonStyles('primary', 'md')}>
                <Download className="h-4 w-4" aria-hidden="true" />
                Unduh foto
              </a>
              <Button variant="secondary" onClick={() => void nativeShare()}>
                <Share2 className="h-4 w-4" aria-hidden="true" />
                Bagikan tautan
              </Button>
              <Button variant="ghost" onClick={() => void copyLink()}>
                {copied ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                {copied ? 'Tersalin' : 'Salin tautan'}
              </Button>
            </div>
          </Card>

          <Card className="bg-coral-soft/25">
            <h2 className="text-[15px] font-semibold text-coral-deep">Mau bikin sendiri?</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
              BarengBooth gratis dan tanpa install. Jepret sendiri atau ajak seseorang lewat kode
              room enam huruf.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link to="/solo" className={buttonStyles('primary', 'sm')}>
                Studio solo
              </Link>
              <Link to="/ruang/baru" className={buttonStyles('secondary', 'sm')}>
                Buat room berdua
              </Link>
            </div>
          </Card>
        </aside>
      </div>
    </>
  )
}
