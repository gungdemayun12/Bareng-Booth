import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Moon, Settings, Sun, Trash2, UserRound } from 'lucide-react'
import type { MeResponse } from '@barengbooth/shared'
import { deleteMyAccount, fetchMe, updateProfileName } from '@/lib/api'
import { AppNav } from '@/components/AppNav'
import { Button, buttonStyles } from '@/components/Button'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Card, PageHeader } from '@/components/Section'
import { useTheme, type Theme } from '@/lib/theme'
import { usePageTitle } from '@/lib/usePageTitle'

export function SettingsPage() {
  usePageTitle('Pengaturan akun')
  const navigate = useNavigate()
  const [theme, setTheme] = useTheme()

  const [user, setUser] = useState<MeResponse['user'] | null>(null)
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const me = await fetchMe()
        if (!alive) return
        setUser(me.user)
        setName(me.user?.name ?? '')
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

  const handleSaveName = async () => {
    const trimmed = name.trim()
    if (trimmed.length < 1) {
      setError('Nama tidak boleh kosong.')
      return
    }
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await updateProfileName(trimmed)
      setUser((prev) => (prev ? { ...prev, name: trimmed } : prev))
      setNotice('Nama berhasil diperbarui.')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Gagal menyimpan nama.')
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async () => {
    setBusy(true)
    setError(null)
    try {
      await deleteMyAccount()
      setConfirmDelete(false)
      navigate('/app')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Gagal menghapus akun.')
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <PageHeader
        eyebrow="Pengaturan"
        title="Memuat pengaturan..."
        description="Sebentar, kami sedang mengecek sesi masukmu."
      />
    )
  }

  if (!user) {
    return (
      <>
        <PageHeader
          eyebrow="Pengaturan"
          title="Masuk dulu untuk membuka pengaturan akun."
          description="Ganti nama tampilan, atur tema, atau hapus akunmu setelah masuk dengan Google."
        />
        <div className="container-page py-10 sm:py-14">
          <div className="mx-auto max-w-xl">
            <Card>
              <span className="flex h-11 w-11 items-center justify-center rounded-md bg-coral-soft text-coral-deep">
                <Settings className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="mt-5 flex flex-wrap gap-3">
                <a
                  href="/api/auth/google?redirect=/app/pengaturan"
                  className={buttonStyles('primary', 'md')}
                >
                  <UserRound className="h-4 w-4" aria-hidden="true" />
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
        eyebrow="Pengaturan"
        title="Pengaturan akun"
        description="Kelola profil, tampilan, dan akunmu."
        aside={<AppNav />}
      />

      <div className="container-page flex max-w-3xl flex-col gap-8 py-8 sm:py-10">
        {banner}

        <Card>
          <h2 className="text-lg font-semibold tracking-tight text-ink">Profil</h2>
          <p className="mt-1 text-[13px] text-ink-soft">
            Nama tampilan muncul di room dan sebagai pemilik foto saat dibagikan.
          </p>
          <div className="mt-4 flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold text-ink">Nama tampilan</span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={40}
                className="h-11 rounded-md border-2 border-field/60 bg-surface px-3 text-[14px] text-ink outline-none focus:border-ink"
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
                  Email
                </p>
                <p className="mt-1 break-all text-[14px] text-ink">{user.email}</p>
              </div>
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
                  Kode teman
                </p>
                <p className="mt-1 font-display text-lg tracking-[0.2em] text-ink">
                  {user.friendCode}
                </p>
              </div>
            </div>
            <div>
              <Button onClick={() => void handleSaveName()} disabled={busy || name.trim() === user.name}>
                Simpan nama
              </Button>
            </div>
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold tracking-tight text-ink">Tampilan</h2>
          <p className="mt-1 text-[13px] text-ink-soft">
            Pilih tema terang atau gelap. Pilihan ini tersimpan di perangkatmu.
          </p>
          <div
            role="group"
            aria-label="Pilih tema tampilan"
            className="mt-4 grid max-w-sm grid-cols-2 gap-2"
          >
            {(
              [
                ['light', 'Terang', Sun],
                ['dark', 'Gelap', Moon],
              ] as Array<[Theme, string, typeof Sun]>
            ).map(([value, label, Icon]) => {
              const active = theme === value
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTheme(value)}
                  className={`inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md border-2 text-[13px] font-semibold transition-colors ${
                    active
                      ? 'border-ink bg-ink text-paper'
                      : 'border-field/60 bg-surface text-ink-soft hover:border-ink hover:text-ink'
                  }`}
                >
                  <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                  {label}
                </button>
              )
            })}
          </div>
        </Card>

        <Card className="border-danger/40">
          <h2 className="text-lg font-semibold tracking-tight text-danger-deep">Hapus akun</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
            Menghapus akun akan menghapus galeri foto, riwayat room, dan temanmu secara permanen.
            Tindakan ini tidak bisa dibatalkan.
          </p>
          <Button
            variant="danger"
            className="mt-4"
            onClick={() => setConfirmDelete(true)}
            disabled={busy}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Hapus akun saya
          </Button>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Hapus akun permanen?"
        description="Semua data akunmu, termasuk galeri dan riwayat room, akan dihapus dan tidak bisa dikembalikan."
        confirmLabel="Ya, hapus akun"
        cancelLabel="Batal"
        busy={busy}
        tone="danger"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void handleDelete()}
      />
    </>
  )
}
