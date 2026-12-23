import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, Ticket, Users } from 'lucide-react'
import type { InviteDetailResponse } from '@barengbooth/shared'
import { ApiClientError, acceptInvite, fetchMe, getInvite } from '@/lib/api'
import { Button, buttonStyles } from '@/components/Button'
import { Card, PageHeader } from '@/components/Section'
import { usePageTitle } from '@/lib/usePageTitle'

const STATUS_COPY: Record<InviteDetailResponse['status'], string> = {
  pending: 'Undangan masih berlaku.',
  accepted: 'Undangan ini sudah kamu terima.',
  declined: 'Undangan ini sudah ditolak.',
  expired: 'Undangan ini sudah kedaluwarsa.',
}

export function InvitePage() {
  const { token = '' } = useParams<{ token: string }>()
  const navigate = useNavigate()
  const [invite, setInvite] = useState<InviteDetailResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [loggedIn, setLoggedIn] = useState(false)
  const [accepting, setAccepting] = useState(false)

  usePageTitle('Undangan room')

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(null)
    void Promise.all([
      getInvite(token).catch((caught) => {
        if (caught instanceof ApiClientError && caught.code === 'NOT_FOUND') return null
        throw caught
      }),
      fetchMe().catch(() => ({ user: null })),
    ])
      .then(([detail, me]) => {
        if (!alive) return
        setInvite(detail)
        setLoggedIn(Boolean(me?.user))
      })
      .catch((caught) => {
        if (!alive) return
        setError(caught instanceof Error ? caught.message : 'Gagal memuat undangan.')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [token])

  const handleAccept = async () => {
    if (!invite?.room) return
    setAccepting(true)
    setError(null)
    try {
      await acceptInvite(token)
      navigate(`/ruang/gabung/${invite.room.code}`)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Gagal menerima undangan.')
    } finally {
      setAccepting(false)
    }
  }

  if (loading) {
    return (
      <PageHeader
        eyebrow="Undangan room"
        title="Membuka undangan..."
        description="Sebentar, kami sedang memvalidasi tautan undanganmu."
      />
    )
  }

  const valid = Boolean(invite?.valid && invite.room)

  return (
    <>
      <PageHeader
        eyebrow="Undangan room"
        title={valid ? 'Kamu diundang ke sebuah room!' : 'Undangan tidak bisa dipakai.'}
        description={
          valid
            ? `${invite?.inviterName ?? 'Seorang teman'} mengajakmu foto bareng di BarengBooth.`
            : (invite ? STATUS_COPY[invite.status] : (error ?? 'Undangan tidak ditemukan.'))
        }
      />

      <div className="container-page py-10 sm:py-14">
        <div className="mx-auto max-w-2xl">
          <Card>
            <span className="flex h-11 w-11 items-center justify-center rounded-md bg-coral-soft text-coral-deep">
              <Ticket className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>

            {valid && invite?.room ? (
              <>
                <div className="mt-4 flex flex-col gap-1">
                  <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
                    Room
                  </p>
                  <p className="font-display text-2xl font-semibold text-ink">
                    {invite.room.name || `Room ${invite.room.code}`}
                  </p>
                  <p className="text-[13px] text-ink-soft">
                    Kode <span className="font-semibold tracking-[0.16em]">{invite.room.code}</span>{' '}
                    · {invite.room.seatsLeft} kursi tersisa
                  </p>
                </div>

                {error ? (
                  <p
                    role="alert"
                    className="mt-4 rounded-sm border border-coral/40 bg-coral-soft/50 px-3.5 py-2.5 text-[13px] font-medium text-coral-deep"
                  >
                    {error}
                  </p>
                ) : null}

                <div className="mt-5 flex flex-wrap gap-3">
                  {loggedIn ? (
                    <Button onClick={() => void handleAccept()} disabled={accepting}>
                      <Users className="h-4 w-4" aria-hidden="true" />
                      {accepting ? 'Menerima...' : 'Terima & gabung'}
                    </Button>
                  ) : (
                    <a
                      href={`/api/auth/google?redirect=${encodeURIComponent(`/undangan/${token}`)}`}
                      className={buttonStyles('primary', 'md')}
                    >
                      <Users className="h-4 w-4" aria-hidden="true" />
                      Masuk Google & terima
                    </a>
                  )}
                  <Link
                    to={`/ruang/gabung/${invite.room.code}`}
                    className={buttonStyles('secondary', 'md')}
                  >
                    Gabung tanpa login
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
                <p className="mt-3 text-[12px] leading-relaxed text-ink-soft">
                  Kamu tetap bisa ikut sebagai tamu hanya dengan kode room. Masuk Google kalau ingin
                  hasil fotonya tersimpan di galeri akunmu.
                </p>
              </>
            ) : (
              <>
                <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
                  {invite ? STATUS_COPY[invite.status] : (error ?? 'Undangan tidak ditemukan.')} Minta
                  pengirimnya mengundang ulang, atau minta kode room-nya langsung.
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <Link to="/ruang/gabung" className={buttonStyles('primary', 'md')}>
                    Gabung dengan kode
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link to="/" className={buttonStyles('ghost', 'md')}>
                    Kembali ke beranda
                  </Link>
                </div>
              </>
            )}
          </Card>
        </div>
      </div>
    </>
  )
}
