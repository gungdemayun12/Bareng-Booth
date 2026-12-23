import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LayoutGrid, Pencil, Plus, ShieldAlert, Trash2, X } from 'lucide-react'
import type { AdminCatalogItem, AdminCatalogUpsert, CatalogKind } from '@barengbooth/shared'
import {
  createAdminCatalogItem,
  deleteAdminCatalogItem,
  getAdminMe,
  listAdminCatalog,
  updateAdminCatalogItem,
} from '@/lib/api'
import { Button, buttonStyles } from '@/components/Button'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Card, PageHeader } from '@/components/Section'
import { usePageTitle } from '@/lib/usePageTitle'

const KINDS: Array<{ id: CatalogKind; label: string; detailLabel: string }> = [
  { id: 'templates', label: 'Frame', detailLabel: 'Deskripsi' },
  { id: 'borders', label: 'Bingkai', detailLabel: 'Kunci pratinjau' },
  { id: 'backgrounds', label: 'Latar', detailLabel: 'Nilai / gradien' },
  { id: 'stickers', label: 'Stiker', detailLabel: 'Kunci gambar' },
]

const EMPTY_FORM: AdminCatalogUpsert = {
  slug: '',
  name: '',
  category: 'klasik',
  isActive: true,
  sortOrder: 0,
  detail: '',
}

export function AdminPage() {
  usePageTitle('Panel admin')
  const [checking, setChecking] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [loggedIn, setLoggedIn] = useState(false)

  const [kind, setKind] = useState<CatalogKind>('templates')
  const [items, setItems] = useState<AdminCatalogItem[]>([])
  const [listing, setListing] = useState(false)
  const [form, setForm] = useState<AdminCatalogUpsert>(EMPTY_FORM)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<AdminCatalogItem | null>(null)

  useEffect(() => {
    let alive = true
    void getAdminMe()
      .then((data) => {
        if (!alive) return
        setIsAdmin(data.isAdmin)
        setLoggedIn(Boolean(data.email))
      })
      .catch(() => {
        if (alive) setIsAdmin(false)
      })
      .finally(() => {
        if (alive) setChecking(false)
      })
    return () => {
      alive = false
    }
  }, [])

  const loadItems = useCallback(async (target: CatalogKind) => {
    setListing(true)
    try {
      const data = await listAdminCatalog(target)
      setItems(data.items)
    } finally {
      setListing(false)
    }
  }, [])

  useEffect(() => {
    if (!isAdmin) return
    setError(null)
    setNotice(null)
    setEditingId(null)
    setForm(EMPTY_FORM)
    void loadItems(kind).catch((caught) => {
      setError(caught instanceof Error ? caught.message : 'Gagal memuat katalog.')
    })
  }, [isAdmin, kind, loadItems])

  const resetForm = () => {
    setForm(EMPTY_FORM)
    setEditingId(null)
  }

  const handleSubmit = async () => {
    if (!form.slug.trim() || !form.name.trim()) {
      setError('Slug dan nama wajib diisi.')
      return
    }
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const payload: AdminCatalogUpsert = {
        ...form,
        slug: form.slug.trim(),
        name: form.name.trim(),
        category: form.category.trim() || 'klasik',
        detail: form.detail?.trim() ? form.detail.trim() : null,
      }
      if (editingId) {
        await updateAdminCatalogItem(kind, editingId, payload)
        setNotice('Item diperbarui.')
      } else {
        await createAdminCatalogItem(kind, payload)
        setNotice('Item ditambahkan.')
      }
      resetForm()
      await loadItems(kind)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Gagal menyimpan item.')
    } finally {
      setBusy(false)
    }
  }

  const startEdit = (item: AdminCatalogItem) => {
    setEditingId(item.id)
    setForm({
      slug: item.slug,
      name: item.name,
      category: item.category || 'klasik',
      isActive: item.isActive,
      sortOrder: item.sortOrder,
      detail: item.detail ?? '',
    })
    setError(null)
    setNotice(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleDelete = async () => {
    if (!pendingDelete) return
    setBusy(true)
    setError(null)
    try {
      await deleteAdminCatalogItem(kind, pendingDelete.id)
      setPendingDelete(null)
      setNotice('Item dihapus.')
      if (editingId === pendingDelete.id) resetForm()
      await loadItems(kind)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Gagal menghapus item.')
    } finally {
      setBusy(false)
    }
  }

  if (checking) {
    return (
      <PageHeader eyebrow="Khusus admin" title="Memeriksa akses..." description="Sebentar." />
    )
  }

  if (!isAdmin) {
    return (
      <>
        <PageHeader
          eyebrow="Khusus admin"
          title="Panel admin hanya untuk akun admin."
          description="Akses dibatasi untuk akun dengan peran admin atau email yang terdaftar sebagai admin."
        />
        <div className="container-page py-10 sm:py-14">
          <div className="mx-auto max-w-2xl">
            <Card>
              <span className="flex h-11 w-11 items-center justify-center rounded-md bg-coral-soft text-coral-deep">
                <ShieldAlert className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
                {loggedIn
                  ? 'Akunmu belum diberi peran admin. Hubungi pemilik aplikasi untuk membuka akses.'
                  : 'Masuk dengan akun admin untuk membuka panel ini.'}
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                {!loggedIn ? (
                  <a href="/api/auth/google?redirect=/admin" className={buttonStyles('primary', 'md')}>
                    Masuk dengan Google
                  </a>
                ) : null}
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

  const activeMeta = KINDS.find((entry) => entry.id === kind) ?? KINDS[0]!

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
        eyebrow="Khusus admin"
        title="Panel katalog"
        description="Kelola frame, bingkai, latar, dan stiker yang tampil di studio."
        aside={
          <div className="flex flex-wrap gap-1.5">
            {KINDS.map((entry) => (
              <button
                key={entry.id}
                type="button"
                aria-pressed={kind === entry.id}
                onClick={() => setKind(entry.id)}
                className={`inline-flex min-h-11 cursor-pointer items-center rounded-full px-4 py-2 text-[13px] font-semibold transition-colors ${
                  kind === entry.id
                    ? 'bg-ink text-paper'
                    : 'border border-line bg-surface text-ink-soft hover:text-ink'
                }`}
              >
                {entry.label}
              </button>
            ))}
          </div>
        }
      />

      <div className="container-page flex flex-col gap-8 py-8 sm:py-10">
        {banner}

        <Card>
          <div className="flex items-center justify-between gap-3">
            <h2 className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight text-ink">
              <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
              {editingId ? 'Ubah item' : `Tambah ${activeMeta.label.toLowerCase()}`}
            </h2>
            {editingId ? (
              <Button variant="ghost" size="sm" onClick={resetForm}>
                <X size={14} aria-hidden="true" />
                Batal ubah
              </Button>
            ) : null}
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold text-ink">Slug</span>
              <input
                value={form.slug}
                onChange={(event) => setForm((prev) => ({ ...prev, slug: event.target.value }))}
                placeholder="mis. frame-ldr-hangat"
                className="h-11 rounded-md border-2 border-field/60 bg-surface px-3 text-[14px] text-ink outline-none focus:border-ink"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold text-ink">Nama</span>
              <input
                value={form.name}
                onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                placeholder="mis. LDR Hangat"
                className="h-11 rounded-md border-2 border-field/60 bg-surface px-3 text-[14px] text-ink outline-none focus:border-ink"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold text-ink">Kategori</span>
              <input
                value={form.category}
                onChange={(event) => setForm((prev) => ({ ...prev, category: event.target.value }))}
                placeholder="mis. klasik"
                className="h-11 rounded-md border-2 border-field/60 bg-surface px-3 text-[14px] text-ink outline-none focus:border-ink"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold text-ink">Urutan</span>
              <input
                type="number"
                min={0}
                value={form.sortOrder}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, sortOrder: Number(event.target.value) || 0 }))
                }
                className="h-11 rounded-md border-2 border-field/60 bg-surface px-3 text-[14px] text-ink outline-none focus:border-ink"
              />
            </label>
            <label className="flex flex-col gap-1.5 sm:col-span-2">
              <span className="text-[13px] font-semibold text-ink">{activeMeta.detailLabel}</span>
              <input
                value={form.detail ?? ''}
                onChange={(event) => setForm((prev) => ({ ...prev, detail: event.target.value }))}
                className="h-11 rounded-md border-2 border-field/60 bg-surface px-3 text-[14px] text-ink outline-none focus:border-ink"
              />
            </label>
            <label className="flex min-h-11 items-center gap-2.5 text-[13px] text-ink">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(event) => setForm((prev) => ({ ...prev, isActive: event.target.checked }))}
                className="h-5 w-5 rounded-[4px] border-line accent-coral"
              />
              Tampilkan di studio
            </label>
          </div>

          <div className="mt-4">
            <Button onClick={() => void handleSubmit()} disabled={busy}>
              {editingId ? 'Simpan perubahan' : 'Tambah item'}
            </Button>
          </div>
        </Card>

        <section>
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold text-ink">
              Daftar {activeMeta.label.toLowerCase()} ({items.length})
            </h2>
            {listing ? <span className="text-[12px] text-ink-soft">Memuat...</span> : null}
          </div>

          {items.length === 0 && !listing ? (
            <Card className="mt-3 border-dashed bg-paper-deep/25 p-6 text-center">
              <LayoutGrid size={28} strokeWidth={1.5} className="mx-auto text-ink-soft" aria-hidden="true" />
              <p className="mx-auto mt-2 max-w-[44ch] text-sm text-ink-soft">
                Belum ada item di kategori ini.
              </p>
            </Card>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-line text-[11px] uppercase tracking-[0.14em] text-ink-soft">
                    <th className="px-3 py-2 font-semibold">Nama</th>
                    <th className="px-3 py-2 font-semibold">Slug</th>
                    <th className="px-3 py-2 font-semibold">Kategori</th>
                    <th className="px-3 py-2 font-semibold">Urutan</th>
                    <th className="px-3 py-2 font-semibold">Status</th>
                    <th className="px-3 py-2 text-right font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id} className="border-b border-line/70">
                      <td className="px-3 py-2.5 font-medium text-ink">{item.name}</td>
                      <td className="px-3 py-2.5 text-ink-soft">{item.slug}</td>
                      <td className="px-3 py-2.5 text-ink-soft">{item.category || '—'}</td>
                      <td className="px-3 py-2.5 text-ink-soft">{item.sortOrder}</td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            item.isActive
                              ? 'bg-mint-soft text-mint-deep'
                              : 'bg-paper-deep text-ink-soft'
                          }`}
                        >
                          {item.isActive ? 'aktif' : 'nonaktif'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button variant="secondary" size="sm" onClick={() => startEdit(item)}>
                            <Pencil size={13} aria-hidden="true" />
                            Ubah
                          </Button>
                          <button
                            type="button"
                            aria-label={`Hapus ${item.name}`}
                            disabled={busy}
                            onClick={() => setPendingDelete(item)}
                            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-md border border-line text-danger-deep transition-colors hover:bg-danger/10"
                          >
                            <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Hapus item katalog?"
        description={`Item “${pendingDelete?.name ?? ''}” akan dihapus dari katalog. Tindakan ini tidak bisa dibatalkan.`}
        confirmLabel="Ya, hapus"
        cancelLabel="Batal"
        busy={busy}
        tone="danger"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void handleDelete()}
      />
    </>
  )
}
