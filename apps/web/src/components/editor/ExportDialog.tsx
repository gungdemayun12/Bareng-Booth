import { useEffect, useRef, useState } from 'react'
import { Check, CloudUpload, Download, Share2, X } from 'lucide-react'
import { Button } from '../Button'
import { downloadBlob } from '@/lib/image'
import { fetchCurrentUser, saveToGallery, type AuthUser } from '@/lib/auth'
import {
  OUTPUT_LABELS,
  generateExport,
  type ExportFormat,
  type ExportOptions,
  type ExportOutput,
} from '@/lib/editor/export'
import { computeOutputScale } from '@/lib/editor/render'
import { getBackdrop } from '@/lib/editor/photoBackdrop'
import type { EditorDoc } from '@/lib/editor/types'

interface ExportDialogProps {
  open: boolean
  onClose: () => void
  doc: EditorDoc
  photos: (string | null)[]
  liveClips?: (string[] | null)[]
  roomCode?: string | null
}

export function ExportDialog({
  open,
  onClose,
  doc,
  photos,
  liveClips,
  roomCode,
}: ExportDialogProps) {
  const hasLivePhoto = Boolean(liveClips?.some((clip) => (clip?.length ?? 0) > 1))
  const OUTPUTS: ExportOutput[] = [
    'framed',
    'print4r',
    'gif',
    'boomerang',
    ...(hasLivePhoto ? (['live'] as ExportOutput[]) : []),
    'plain',
    'raw',
    'zip',
  ]
  const [output, setOutput] = useState<ExportOutput>('framed')
  const [format, setFormat] = useState<ExportFormat>('png')
  const [quality, setQuality] = useState(92)
  const [scale, setScale] = useState<1 | 2>(1)
  const [busy, setBusy] = useState(false)
  const [savingGallery, setSavingGallery] = useState(false)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [savedGalleryUrl, setSavedGalleryUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ names: string[]; notes: string[] } | null>(null)
  const closeRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    setResult(null)
    setSavedGalleryUrl(null)
    setBusy(false)
    setSavingGallery(false)
    void fetchCurrentUser().then((me) => setUser(me))
    const timer = window.setTimeout(() => closeRef.current?.focus(), 30)
    return () => window.clearTimeout(timer)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        event.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, busy, onClose])

  if (!open) return null

  const photoCount = photos.filter(Boolean).length
  const dims = computeOutputScale(doc.layoutId, scale)
  const activeBackdrop = getBackdrop(doc.backdropId)
  const showFormat = output === 'framed' || output === 'plain' || output === 'print4r'
  const showScale = output === 'framed' || output === 'plain' || output === 'zip'

  const handleExport = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      const options: ExportOptions = {
        output,
        format: output === 'zip' ? 'png' : format,
        quality,
        scale,
        roomCode,
        liveClips,
      }
      const generated = await generateExport(doc, photos, options)
      for (const file of generated.files) {
        downloadBlob(file.blob, file.name)
        await new Promise((resolve) => window.setTimeout(resolve, 140))
      }
      setResult({ names: generated.files.map((file) => file.name), notes: generated.notes })

      // Jika sudah login Google, simpan otomatis ke Galeri Akun saat ekspor.
      const currentUser = user ?? (await fetchCurrentUser())
      if (currentUser) {
        setUser(currentUser)
      }
      if (currentUser && !savedGalleryUrl) {
        try {
          const framed = await generateExport(doc, photos, {
            output: 'framed',
            format: 'jpg',
            quality: 90,
            scale: 1,
            roomCode,
          })
          const galleryFile = framed.files[0]
          if (galleryFile) {
            const galleryDims = computeOutputScale(doc.layoutId, 1)
            const saved = await saveToGallery({
              blob: galleryFile.blob,
              filename: galleryFile.name,
              title: doc.dynamic.title || doc.dynamic.names || 'Hasil BarengBooth',
              layoutId: doc.layoutId,
              templateId: doc.templateId,
              borderId: doc.borderId,
              width: galleryDims.width,
              height: galleryDims.height,
            })
            setSavedGalleryUrl(saved.fileUrl)
          }
        } catch (galleryErr) {
          setError(
            galleryErr instanceof Error
              ? `Unduhan berhasil, tapi gagal menyimpan ke galeri: ${galleryErr.message}`
              : 'Unduhan berhasil, tapi gagal menyimpan ke galeri.',
          )
        }
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Ekspor gagal. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  const handleShare = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const targetOutput: ExportOutput =
        output === 'zip' || output === 'raw' ? 'framed' : output
      const generated = await generateExport(doc, photos, {
        output: targetOutput,
        format: targetOutput === 'live' ? 'png' : format,
        quality,
        scale: 1,
        roomCode,
        liveClips,
      })
      const first = generated.files[0]
      if (!first) throw new Error('File hasil foto tidak tersedia untuk dibagikan.')
      const shareFile = new File([first.blob], first.name, {
        type: first.blob.type || 'image/png',
      })
      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        (!navigator.canShare || navigator.canShare({ files: [shareFile] }))
      ) {
        await navigator.share({
          title: doc.dynamic.title || 'Hasil Foto BarengBooth',
          text: 'Lihat hasil foto barengku di BarengBooth!',
          files: [shareFile],
        })
      } else {
        downloadBlob(first.blob, first.name)
        setError('Browser ini belum mendukung Web Share file langsung, jadi file diunduh untuk dibagikan manual.')
      }
    } catch (caught) {
      if (caught instanceof Error && caught.name === 'AbortError') return
      setError(caught instanceof Error ? caught.message : 'Gagal membagikan file.')
    } finally {
      setBusy(false)
    }
  }

  const handleSaveToGallery = async (): Promise<void> => {
    setSavingGallery(true)
    setError(null)
    setSavedGalleryUrl(null)
    try {
      const generated = await generateExport(doc, photos, {
        output: 'framed',
        format: 'jpg',
        quality: 90,
        scale: 1,
        roomCode,
      })
      const first = generated.files[0]
      if (!first) throw new Error('Gagal membuat gambar untuk galeri.')
      const galleryDims = computeOutputScale(doc.layoutId, 1)
      const saved = await saveToGallery({
        blob: first.blob,
        filename: first.name,
        title: doc.dynamic.title || doc.dynamic.names || 'Hasil BarengBooth',
        layoutId: doc.layoutId,
        templateId: doc.templateId,
        borderId: doc.borderId,
        width: galleryDims.width,
        height: galleryDims.height,
      })
      setSavedGalleryUrl(saved.fileUrl)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Gagal menyimpan ke galeri.')
    } finally {
      setSavingGallery(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0b0912]/65 p-0 sm:items-center sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-dialog-title"
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-lg border-2 border-ink bg-surface p-5 shadow-sticker sm:rounded-lg sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-coral-deep">
              Ekspor
            </p>
            <h2
              id="export-dialog-title"
              className="mt-1 font-display text-2xl font-semibold text-ink"
            >
              Simpan hasil photobooth
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Tutup dialog ekspor"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-ink/50 text-ink transition-colors hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X size={18} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <fieldset className="mt-5">
          <legend className="text-[13px] font-semibold text-ink">Jenis file</legend>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {OUTPUTS.map((option) => {
              const active = output === option
              const label = OUTPUT_LABELS[option]
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setOutput(option)
                    setResult(null)
                  }}
                  className={`flex min-h-11 flex-col items-start gap-0.5 rounded-md border-2 px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                    active ? 'border-ink bg-coral-soft' : 'border-ink/50 bg-surface hover:bg-paper'
                  }`}
                >
                  <span className="flex w-full items-center justify-between gap-2 text-sm font-semibold text-ink">
                    {label.title}
                    {active ? (
                      <Check size={16} strokeWidth={1.5} aria-hidden="true" className="shrink-0" />
                    ) : null}
                  </span>
                  <span className="text-xs leading-relaxed text-ink-soft">{label.description}</span>
                </button>
              )
            })}
          </div>
        </fieldset>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {showFormat ? (
            <fieldset>
              <legend className="text-[13px] font-semibold text-ink">Format gambar</legend>
              <div className="mt-2 flex gap-2">
                {(['png', 'jpg'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={format === option}
                    onClick={() => {
                      setFormat(option)
                      setResult(null)
                    }}
                    className={`h-11 flex-1 rounded-md border-2 text-sm font-semibold uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                      format === option
                        ? 'border-ink bg-coral-soft text-ink'
                        : 'border-ink/50 bg-surface text-ink-soft hover:bg-paper hover:text-ink'
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </fieldset>
          ) : (
            <div className="rounded-md border border-line bg-paper px-3 py-2.5 text-xs leading-relaxed text-ink-soft">
              {output === 'raw'
                ? `${photoCount} file JPEG asli akan diunduh. Browser mungkin meminta izin unduhan ganda.`
                : output === 'gif' || output === 'boomerang'
                  ? 'GIF animasi selalu berekstensi .gif dan diputar berulang tanpa suara.'
                  : 'Paket ZIP selalu memakai PNG untuk hasil grid dan hiasan.'}
            </div>
          )}

          {showScale ? (
            <fieldset>
              <legend className="text-[13px] font-semibold text-ink">Skala keluaran</legend>
              <div className="mt-2 flex gap-2">
                {([1, 2] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={scale === option}
                    onClick={() => {
                      setScale(option)
                      setResult(null)
                    }}
                    className={`h-11 flex-1 rounded-md border-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                      scale === option
                        ? 'border-ink bg-coral-soft text-ink'
                        : 'border-ink/50 bg-surface text-ink-soft hover:bg-paper hover:text-ink'
                    }`}
                  >
                    {option}x
                  </button>
                ))}
              </div>
            </fieldset>
          ) : null}
        </div>

        {(showFormat && format === 'jpg') || output === 'zip' ? (
          <div className="mt-4">
            <label htmlFor="export-quality" className="text-[13px] font-semibold text-ink">
              Kualitas JPEG: <span className="tabular-nums">{quality}</span>
            </label>
            <input
              id="export-quality"
              type="range"
              min={80}
              max={100}
              step={1}
              value={quality}
              onChange={(event) => setQuality(Number(event.target.value))}
              className="mt-2 h-11 w-full accent-coral"
            />
            <p className="text-xs text-ink-soft">
              {output === 'zip'
                ? 'Dipakai untuk foto mentah di dalam paket.'
                : 'Berlaku untuk hasil grid dan hiasan berformat JPG.'}
            </p>
          </div>
        ) : null}

        {showScale ? (
          <div className="mt-4 rounded-md border border-line bg-paper px-3.5 py-3 text-sm text-ink">
            <p className="font-semibold">Perkiraan ukuran</p>
            <p className="mt-0.5 text-ink-soft">
              <span className="tabular-nums">
                {dims.width} x {dims.height} px
              </span>
              {dims.clamped
                ? ', dibatasi agar tidak melebihi 4096 px atau 16 megapiksel.'
                : `, skala ${scale}x dari kanvas referensi.`}
            </p>
          </div>
        ) : null}

        {activeBackdrop ? (
          <p className="mt-4 rounded-md border border-line bg-paper px-3.5 py-2.5 text-xs leading-relaxed text-ink-soft">
            Latar pas foto {activeBackdrop.name} ikut diterapkan ke Grid polos, Hasil hiasan, GIF,
            Boomerang, dan Paket ZIP. Foto mentah tetap memakai file asli.
          </p>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="mt-4 rounded-md border border-danger/40 bg-danger/5 px-3.5 py-2.5 text-sm font-medium text-danger-deep"
          >
            {error}
          </p>
        ) : null}

        {result ? (
          <div
            role="status"
            className="mt-4 rounded-md border border-mint bg-mint-soft px-3.5 py-3 text-sm text-ink"
          >
            <p className="font-semibold">Unduhan dimulai</p>
            <ul className="mt-1 space-y-0.5 text-xs text-ink-soft">
              {result.names.map((name) => (
                <li key={name} className="break-all">
                  {name}
                </li>
              ))}
            </ul>
            {result.notes.map((note) => (
              <p key={note} className="mt-1.5 text-xs text-ink-soft">
                {note}
              </p>
            ))}
          </div>
        ) : null}

        {savedGalleryUrl ? (
          <div
            role="status"
            className="mt-4 flex items-center justify-between gap-3 rounded-md border border-mint bg-mint-soft px-3.5 py-3 text-sm text-ink"
          >
            <span className="font-semibold">Tersimpan di Galeri Akun!</span>
            <a
              href="/app"
              className="text-xs font-semibold text-mint-deep underline underline-offset-4"
            >
              Buka galeri
            </a>
          </div>
        ) : null}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
          <Button variant="ghost" onClick={onClose} disabled={busy || savingGallery}>
            Tutup
          </Button>
          {user ? (
            <Button
              variant="secondary"
              onClick={handleSaveToGallery}
              disabled={busy || savingGallery || photoCount === 0}
            >
              <CloudUpload size={17} strokeWidth={1.5} aria-hidden="true" />
              {savingGallery ? 'Menyimpan...' : 'Simpan ke Galeri'}
            </Button>
          ) : (
            <a
              href="/api/auth/google?redirect=/app"
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-md border border-line bg-paper px-3.5 text-[13px] font-semibold text-ink transition-colors hover:bg-paper-deep"
            >
              <CloudUpload size={16} strokeWidth={1.5} aria-hidden="true" />
              Masuk Google untuk simpan
            </a>
          )}
          <Button variant="secondary" onClick={handleShare} disabled={busy || savingGallery || photoCount === 0}>
            <Share2 size={17} strokeWidth={1.5} aria-hidden="true" />
            Bagikan
          </Button>
          <Button onClick={handleExport} disabled={busy || savingGallery || photoCount === 0}>
            <Download size={18} strokeWidth={1.5} aria-hidden="true" />
            {busy ? 'Menyiapkan file...' : 'Unduh sekarang'}
          </Button>
        </div>
        {photoCount === 0 ? (
          <p className="mt-2 text-xs text-danger-deep">
            Belum ada foto, jadi belum ada yang bisa diekspor.
          </p>
        ) : null}
      </div>
    </div>
  )
}
