import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  CalendarClock,
  Check,
  Copy,
  Download,
  Globe,
  Images,
  Lock,
  LogOut,
  Trash2,
  UserRound,
} from 'lucide-react'
import { LIMITS } from '@barengbooth/shared'
import { Button, buttonStyles } from '@/components/Button'
import { AppNav } from '@/components/AppNav'
import { FramePreview } from '@/components/editor/FramePreview'
import { Card, PageHeader } from '@/components/Section'
import { FRAME_COLLECTIONS } from '@/lib/editor/collections'
import {
  deleteGalleryItem,
  fetchCurrentUser,
  fetchGallery,
  logoutUser,
  toggleGalleryVisibility,
  type AuthUser,
  type GalleryItem,
  type RoomHistoryItem,
} from '@/lib/auth'
import { usePageTitle } from '@/lib/usePageTitle'

const benefits = [
  {
    icon: UserRound,
    title: 'Masuk dengan Google',
    body: 'Satu klik, tanpa password baru. Cukup pakai akun Google yang sudah ada di perangkatmu.',
  },
  {
    icon: Images,
    title: 'Galeri pribadi',
    body: `Semua strip tersimpan rapi selama ${LIMITS.USER_GALLERY_RETENTION_DAYS} hari, lengkap dengan tautan berbagi.`,
  },
  {
    icon: Lock,
    title: 'Kontrol akses',
    body: 'Foto privat hanya bisa dibuka pemiliknya. Tautan berbagi memakai slug acak.',
  },
  {
    icon: CalendarClock,
    title: 'Riwayat room',
    body: 'Lihat kembali room yang pernah kamu buat atau ikuti.',
  },
]

const galleryPreview = FRAME_COLLECTIONS.slice(0, 4)

function formatDate(ms: number): string {
  return new Date(ms).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function AppAccount() {
  usePageTitle('Akun & galeri')
  const [searchParams] = useSearchParams()
  const authError = searchParams.get('auth_error')

  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<GalleryItem[]>([])
  const [rooms, setRooms] = useState<RoomHistoryItem[]>([])
  const [busyId, setBusyId] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(
    authError ? 'Login Google dibatalkan atau gagal. Silakan coba lagi.' : null,
  )

  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const me = await fetchCurrentUser()
        if (!alive) return
        setUser(me)
        if (me) {
          const data = await fetchGallery()
          if (!alive) return
          setItems(data.items)
          setRooms(data.rooms)
        }
      } catch (caught) {
        if (alive) setError(caught instanceof Error ? caught.message : 'Gagal memuat akun.')
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  const handleLogout = async () => {
    await logoutUser()
    setUser(null)
    setItems([])
    setRooms([])
  }

  const handleToggleVisibility = async (item: GalleryItem) => {
    const next = item.visibility === 'private' ? 'unlisted' : 'private'
    setBusyId(item.id)
    setError(null)
    try {
      const updated = await toggleGalleryVisibility(item.id, next)
      setItems((prev) =>
        prev.map((entry) =>
          entry.id === item.id
            ? { ...entry, visibility: updated.visibility, shareSlug: updated.shareSlug }
            : entry,
        ),
      )
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Gagal memperbarui visibilitas.')
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (id: string) => {
    setBusyId(id)
    setError(null)
    try {
      await deleteGalleryItem(id)
      setItems((prev) => prev.filter((entry) => entry.id !== id))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Gagal menghapus foto.')
    } finally {
      setBusyId(null)
    }
  }

  const copyShareUrl = async (item: GalleryItem) => {
    if (!item.shareSlug) {
      setError('Aktifkan berbagi (Publik) terlebih dahulu agar tautan bisa dibagikan.')
      return
    }
    const url = `${window.location.origin}/g/${item.shareSlug}`
    try {
      await navigator.clipboard.writeText(url)
      setCopiedId(item.id)
      window.setTimeout(() => setCopiedId(null), 2000)
    } catch {
      setError(`Salin tautan manual: ${url}`)
    }
  }

  if (loading) {
    return (
      <>
        <PageHeader
          eyebrow="Akun & galeri"
          title="Memuat akun dan galeri..."
          description="Sebentar, kami sedang mengecek sesi masukmu."
        />
      </>
    )
  }

  if (!user) {
    return (
      <>
        <PageHeader
          eyebrow="Akun & galeri"
          title="Simpan hasil fotomu di akun Google."
          description="Masuk satu klik dengan Google untuk menyimpan hasil strip ke galeri pribadi, membagikan tautan, dan melihat riwayat room."
        />

        <div className="container-page grid gap-10 py-10 sm:py-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
          <div className="flex flex-col gap-6">
            {error ? (
              <p
                role="alert"
                className="rounded-sm border border-coral/40 bg-coral-soft/50 px-3.5 py-2.5 text-[13px] font-medium text-coral-deep"
              >
                {error}
              </p>
            ) : null}

            <div className="flex flex-wrap gap-3">
              <a
                href="/api/auth/google?redirect=/app"
                className={buttonStyles('primary', 'lg', 'gap-2.5')}
              >
                <UserRound className="h-4 w-4" aria-hidden="true" />
                Masuk dengan Google
              </a>
              <Link to="/solo" className={buttonStyles('secondary', 'lg')}>
                Coba studio solo
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <ul className="grid gap-4 sm:grid-cols-2">
              {benefits.map((item) => (
                <li key={item.title} className="rounded-lg border border-line bg-surface p-5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-md bg-coral-soft text-coral-deep">
                    <item.icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <h2 className="mt-3 text-[16px] tracking-tight">{item.title}</h2>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">{item.body}</p>
                </li>
              ))}
            </ul>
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
                  Siap dipakai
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
                        maxEdge={320}
                      />
                    </span>
                    <span className="mt-2 truncate text-[12px] font-semibold text-ink">
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </aside>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader
        compact
        eyebrow="Akun & galeri"
        title={`Halo, ${user.name}`}
        description={`Email: ${user.email} · Kode teman: ${user.friendCode}`}
        aside={
          <div className="flex items-center gap-2.5">
            {user.image ? (
              <img
                src={user.image}
                alt={user.name}
                className="h-10 w-10 rounded-full border border-line object-cover"
              />
            ) : null}
            <Button variant="secondary" size="sm" onClick={() => void handleLogout()}>
              <LogOut size={15} strokeWidth={1.75} aria-hidden="true" />
              Keluar
            </Button>
          </div>
        }
      />

      <div className="container-page flex flex-col gap-10 py-8 sm:py-10">
        <AppNav />

        {error ? (
          <p
            role="alert"
            className="rounded-sm border border-coral/40 bg-coral-soft/50 px-3.5 py-2.5 text-[13px] font-medium text-coral-deep"
          >
            {error}
          </p>
        ) : null}

        <section>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-semibold text-ink">Galeri foto tersimpan</h2>
              <p className="mt-1 text-sm text-ink-soft">
                Simpan hasil fotomu langsung dari tombol Ekspor di editor.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/solo" className={buttonStyles('primary', 'sm')}>
                Buat foto baru
              </Link>
              <Link to="/ruang/baru" className={buttonStyles('secondary', 'sm')}>
                Buat room berdua
              </Link>
            </div>
          </div>

          {items.length === 0 ? (
            <Card className="mt-5 border-dashed bg-paper-deep/25 p-8 text-center">
              <Images size={32} strokeWidth={1.5} className="mx-auto text-ink-soft" aria-hidden="true" />
              <p className="mt-3 font-display text-lg font-semibold text-ink">
                Galeri masih kosong
              </p>
              <p className="mx-auto mt-1 max-w-[44ch] text-sm text-ink-soft">
                Ambil foto di Studio Solo atau Room Berdua, lalu klik{' '}
                <strong>Simpan ke Galeri Akun</strong> di dialog Ekspor.
              </p>
            </Card>
          ) : (
            <ul className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-sticker"
                >
                  <a
                    href={item.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-64 items-center justify-center bg-paper-deep/50 p-3"
                  >
                    <img
                      src={item.fileUrl}
                      alt={item.title}
                      className="max-h-full w-auto rounded-sm object-contain shadow-sm"
                    />
                  </a>
                  <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-ink">{item.title}</p>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-paper-deep px-2 py-0.5 text-[11px] font-semibold text-ink-soft">
                          {item.visibility === 'unlisted' ? (
                            <>
                              <Globe size={11} aria-hidden="true" />
                              Publik
                            </>
                          ) : (
                            <>
                              <Lock size={11} aria-hidden="true" />
                              Privat
                            </>
                          )}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-ink-soft">
                        Disimpan {formatDate(item.createdAt)} · {(item.sizeBytes / 1024).toFixed(0)} KB
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                      <a
                        href={item.fileUrl}
                        download={`${item.title.replace(/\s+/g, '-').toLowerCase()}.png`}
                        className={buttonStyles('secondary', 'sm')}
                      >
                        <Download size={14} strokeWidth={1.75} aria-hidden="true" />
                        Unduh
                      </a>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busyId === item.id}
                        onClick={() => void handleToggleVisibility(item)}
                      >
                        {item.visibility === 'private' ? 'Bagikan' : 'Jadikan privat'}
                      </Button>
                      {item.visibility === 'unlisted' ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void copyShareUrl(item)}
                        >
                          {copiedId === item.id ? (
                            <Check size={14} aria-hidden="true" />
                          ) : (
                            <Copy size={14} aria-hidden="true" />
                          )}
                          {copiedId === item.id ? 'Tersalin' : 'Salin'}
                        </Button>
                      ) : null}
                      <button
                        type="button"
                        aria-label={`Hapus ${item.title}`}
                        disabled={busyId === item.id}
                        onClick={() => void handleDelete(item.id)}
                        className="ml-auto inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-line text-danger-deep transition-colors hover:bg-danger/10"
                      >
                        <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="font-display text-2xl font-semibold text-ink">Riwayat room</h2>
          {rooms.length === 0 ? (
            <p className="mt-2 text-sm text-ink-soft">
              Belum ada room yang tercatat dengan akun Google ini.
            </p>
          ) : (
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {rooms.map((room) => (
                <li
                  key={room.roomId}
                  className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      {room.name || `Room ${room.code}`}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-soft">
                      Kode {room.code} · {room.role === 'host' ? 'Host' : 'Tamu'} ·{' '}
                      {formatDate(room.createdAt)}
                    </p>
                  </div>
                  <Link to={`/ruang/${room.code}`} className={buttonStyles('secondary', 'sm')}>
                    Buka
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
