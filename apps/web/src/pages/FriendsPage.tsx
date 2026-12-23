import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Check, UserPlus, Users, X } from 'lucide-react'
import type { FriendEdgeDto, FriendsListResponse, MeResponse } from '@barengbooth/shared'
import { fetchMe, listFriends, removeFriend, respondFriendRequest, sendFriendRequest } from '@/lib/api'
import { AppNav } from '@/components/AppNav'
import { Button, buttonStyles } from '@/components/Button'
import { Card, PageHeader } from '@/components/Section'
import { usePageTitle } from '@/lib/usePageTitle'

function FriendRow({
  edge,
  actions,
}: {
  edge: FriendEdgeDto
  actions: ReactNode
}) {
  return (
    <li className="flex items-center gap-3 rounded-md border border-line bg-surface p-3">
      {edge.user.image ? (
        <img
          src={edge.user.image}
          alt={edge.user.name}
          className="h-10 w-10 shrink-0 rounded-full border border-line object-cover"
        />
      ) : (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-coral-soft text-[13px] font-semibold text-coral-deep">
          {edge.user.name.charAt(0).toUpperCase()}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold text-ink">{edge.user.name}</p>
        <p className="mt-0.5 text-[12px] text-ink-soft">
          Kode teman <span className="font-semibold tracking-[0.14em]">{edge.user.friendCode}</span>
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">{actions}</div>
    </li>
  )
}

export function FriendsPage() {
  usePageTitle('Teman')
  const [me, setMe] = useState<MeResponse['user'] | null>(null)
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<FriendsListResponse>({ friends: [], incoming: [], outgoing: [] })
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const load = useCallback(async () => {
    const meData = await fetchMe()
    setMe(meData.user)
    if (meData.user) {
      const list = await listFriends()
      setData(list)
    }
  }, [])

  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        await load()
      } catch (caught) {
        if (alive) setError(caught instanceof Error ? caught.message : 'Gagal memuat daftar teman.')
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [load])

  const runAction = async (fn: () => Promise<unknown>, successMessage?: string) => {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await fn()
      await load()
      if (successMessage) setNotice(successMessage)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Terjadi kesalahan. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <PageHeader
        eyebrow="Teman"
        title="Memuat daftar teman..."
        description="Sebentar, kami sedang mengecek sesi masukmu."
      />
    )
  }

  if (!me) {
    return (
      <>
        <PageHeader
          eyebrow="Teman"
          title="Masuk dulu untuk mengelola teman."
          description="Teman disimpan di akunmu. Masuk dengan Google untuk mengirim dan menerima permintaan teman."
        />
        <div className="container-page py-10 sm:py-14">
          <div className="mx-auto max-w-xl">
            <Card>
              <span className="flex h-11 w-11 items-center justify-center rounded-md bg-coral-soft text-coral-deep">
                <Users className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
                Setelah masuk, bagikan kode temanmu atau minta kode teman untuk mulai terhubung.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <a
                  href="/api/auth/google?redirect=/app/teman"
                  className={buttonStyles('primary', 'md')}
                >
                  Masuk dengan Google
                </a>
                <Link to="/app" className={buttonStyles('ghost', 'md')}>
                  Ke galeri
                </Link>
              </div>
            </Card>
          </div>
        </div>
      </>
    )
  }

  const banner = error ? (
    <p
      role="alert"
      className="rounded-sm border border-coral/40 bg-coral-soft/50 px-3.5 py-2.5 text-[13px] font-medium text-coral-deep"
    >
      {error}
    </p>
  ) : notice ? (
    <p
      role="status"
      className="rounded-sm border border-mint/40 bg-mint-soft/50 px-3.5 py-2.5 text-[13px] font-medium text-mint-deep"
    >
      {notice}
    </p>
  ) : null

  return (
    <>
      <PageHeader
        compact
        eyebrow="Teman"
        title="Teman & undangan"
        description="Terhubung dengan teman lewat kode 8 karakter, lalu undang mereka ke room fotomu."
        aside={<AppNav />}
      />

      <div className="container-page flex flex-col gap-8 py-8 sm:py-10">
        {banner}

        <Card>
          <h2 className="text-lg font-semibold tracking-tight text-ink">Kode temanmu</h2>
          <p className="mt-1 text-[13px] text-ink-soft">
            Bagikan kode ini ke teman agar mereka bisa mengirim permintaan kepadamu.
          </p>
          <p className="mt-3 inline-flex rounded-md border border-dashed border-ink/25 bg-paper-deep/40 px-4 py-2.5 font-display text-2xl tracking-[0.28em] text-ink">
            {me.friendCode}
          </p>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold tracking-tight text-ink">Tambah teman</h2>
          <p className="mt-1 text-[13px] text-ink-soft">
            Masukkan kode teman 8 karakter dari orang yang ingin kamu tambahkan.
          </p>
          <form
            className="mt-4 flex flex-wrap gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              const value = code.trim().toUpperCase()
              if (value.length !== 8) {
                setError('Kode teman harus 8 karakter.')
                return
              }
              void runAction(async () => {
                const result = await sendFriendRequest(value)
                setCode('')
                return result
              }, 'Permintaan teman diproses.')
            }}
          >
            <input
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder="Contoh: AB3D5F7H"
              maxLength={8}
              className="h-11 min-w-0 flex-1 rounded-md border-2 border-field/60 bg-surface px-3 text-[14px] tracking-[0.24em] text-ink outline-none placeholder:tracking-normal placeholder:text-ink-soft/70 focus:border-ink"
            />
            <Button type="submit" disabled={busy}>
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Tambah
            </Button>
          </form>
        </Card>

        {data.incoming.length > 0 ? (
          <section>
            <h2 className="font-display text-xl font-semibold text-ink">
              Permintaan masuk ({data.incoming.length})
            </h2>
            <ul className="mt-3 flex flex-col gap-2">
              {data.incoming.map((edge) => (
                <FriendRow
                  key={edge.id}
                  edge={edge}
                  actions={
                    <>
                      <Button
                        size="sm"
                        disabled={busy}
                        onClick={() => void runAction(() => respondFriendRequest(edge.id, 'accept'))}
                      >
                        <Check size={14} aria-hidden="true" />
                        Terima
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        onClick={() => void runAction(() => respondFriendRequest(edge.id, 'decline'))}
                      >
                        <X size={14} aria-hidden="true" />
                        Tolak
                      </Button>
                    </>
                  }
                />
              ))}
            </ul>
          </section>
        ) : null}

        <section>
          <h2 className="font-display text-xl font-semibold text-ink">
            Temanmu ({data.friends.length})
          </h2>
          {data.friends.length === 0 ? (
            <Card className="mt-3 border-dashed bg-paper-deep/25 p-6 text-center">
              <Users size={28} strokeWidth={1.5} className="mx-auto text-ink-soft" aria-hidden="true" />
              <p className="mx-auto mt-2 max-w-[44ch] text-sm text-ink-soft">
                Belum ada teman. Kirim kode temanmu, atau minta kode dari temanmu untuk memulai.
              </p>
            </Card>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {data.friends.map((edge) => (
                <FriendRow
                  key={edge.id}
                  edge={edge}
                  actions={
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() => void runAction(() => removeFriend(edge.id), 'Teman dihapus.')}
                    >
                      Hapus
                    </Button>
                  }
                />
              ))}
            </ul>
          )}
        </section>

        {data.outgoing.length > 0 ? (
          <section>
            <h2 className="font-display text-xl font-semibold text-ink">
              Menunggu jawaban ({data.outgoing.length})
            </h2>
            <ul className="mt-3 flex flex-col gap-2">
              {data.outgoing.map((edge) => (
                <FriendRow
                  key={edge.id}
                  edge={edge}
                  actions={
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() => void runAction(() => removeFriend(edge.id), 'Permintaan dibatalkan.')}
                    >
                      Batalkan
                    </Button>
                  }
                />
              ))}
            </ul>
          </section>
        ) : null}

        <Card className="bg-coral-soft/25">
          <h2 className="text-[15px] font-semibold text-coral-deep">Undang teman ke room</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
            Buka room fotomu, lalu pakai tombol “Undang teman” di halaman room untuk mengirim
            undangan langsung ke temanmu. Undangan akan muncul sebagai tautan{' '}
            <span className="font-medium text-ink">/undangan/…</span>.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/ruang/baru" className={buttonStyles('primary', 'sm')}>
              Buat room
            </Link>
            <Link to="/app" className={buttonStyles('secondary', 'sm')}>
              Ke galeri
            </Link>
          </div>
        </Card>
      </div>
    </>
  )
}
