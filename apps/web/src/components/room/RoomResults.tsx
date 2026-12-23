import { useEffect, useMemo, useRef, useState } from 'react'
import { zipSync } from 'fflate'
import { Check, Download, Pencil, RotateCcw, TriangleAlert, User, Users } from 'lucide-react'
import {
  getLayoutById,
  type CompositionMode,
  type Participant,
  type RoomConfig,
  type SessionPhotoDto,
} from '@barengbooth/shared'
import { Button } from '@/components/Button'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Card, PageHeader } from '@/components/Section'
import { Editor } from '@/components/editor/Editor'
import { fetchPhotoBlob } from '@/lib/api'
import { cn } from '@/lib/cn'
import { createInitialDoc } from '@/lib/editor/defaults'
import { formatEventDate, resolveEventTitle } from '@/lib/event'
import { formatCompactDate, formatStamp } from '@/lib/editor/export'
import { applyFilterToImage, drawDocumentToCanvas, isFilterIdentity } from '@/lib/editor/render'
import type { EditorDoc } from '@/lib/editor/types'
import { canvasToBlob, downloadBlob, drawImageCover, loadImage } from '@/lib/image'
import { COMPOSITION_META } from '@/lib/room/composition'

const assetKey = (participantKey: string, shotIndex: number): string =>
  `${participantKey}:${shotIndex}`

const pad2 = (value: number): string => String(value).padStart(2, '0')

function filePart(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return cleaned || 'peserta'
}

function drawMissingPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  name: string,
): void {
  ctx.save()
  ctx.fillStyle = '#f3e8da'
  ctx.fillRect(x, y, width, height)
  ctx.strokeStyle = '#d8c7b2'
  ctx.lineWidth = Math.max(2, Math.round(Math.min(width, height) / 90))
  ctx.setLineDash([12, 9])
  ctx.strokeRect(x + 6, y + 6, width - 12, height - 12)
  ctx.setLineDash([])
  ctx.fillStyle = '#5e586f'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const base = Math.max(16, Math.round(Math.min(width, height) * 0.075))
  ctx.font = `600 ${base}px "Plus Jakarta Sans", sans-serif`
  ctx.fillText('Foto tidak terkirim', x + width / 2, y + height / 2 - (name ? base * 0.6 : 0))
  if (name) {
    ctx.font = `500 ${Math.round(base * 0.78)}px "Plus Jakarta Sans", sans-serif`
    ctx.fillText(name, x + width / 2, y + height / 2 + base * 0.7)
  }
  ctx.restore()
}

/** Susun panel split per sel: tiap peserta mendapat kolom vertikal, placeholder bila hilang. */
function buildSplitPhotos(
  keys: string[],
  cells: number,
  images: Map<string, HTMLImageElement>,
  nameByKey: Map<string, string>,
): (string | null)[] {
  if (keys.length === 0) return Array.from({ length: cells }, () => null)
  const width = 1200
  const height = 900
  const gap = 8
  const columns = keys.length
  return Array.from({ length: cells }, (_, shotIndex) => {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.fillStyle = '#fff8f0'
    ctx.fillRect(0, 0, width, height)
    const panelWidth = (width - gap * (columns - 1)) / columns
    keys.forEach((key, column) => {
      const x = column * (panelWidth + gap)
      const image = images.get(assetKey(key, shotIndex))
      if (image) {
        drawImageCover(ctx, image, x, 0, panelWidth, height)
      } else {
        drawMissingPanel(ctx, x, 0, panelWidth, height, nameByKey.get(key) ?? '')
      }
    })
    return canvas.toDataURL('image/jpeg', 0.92)
  })
}

export interface RoomResultsProps {
  code: string
  token: string
  selfKey: string
  participants: Participant[]
  sessionId: string
  config: RoomConfig
  photos: SessionPhotoDto[]
  isHost: boolean
  onRetake: () => boolean
  onEndRoom: () => boolean
}

export function RoomResults({
  code,
  token,
  selfKey,
  participants,
  sessionId,
  config,
  photos,
  isHost,
  onRetake,
  onEndRoom,
}: RoomResultsProps) {
  const layout = getLayoutById(config.layoutId)
  const cells = layout.cells

  const [compositionView, setCompositionView] = useState<CompositionMode>(config.compositionMode)
  const isIndividualView = compositionView === 'individual'

  useEffect(() => {
    setCompositionView(config.compositionMode)
  }, [config.compositionMode])

  const [stage, setStage] = useState<'results' | 'editor'>('results')

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [stage])
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [images, setImages] = useState<Map<string, HTMLImageElement>>(new Map())
  const [objectUrls, setObjectUrls] = useState<Map<string, string>>(new Map())
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loadVersion, setLoadVersion] = useState(0)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [previewState, setPreviewState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [busyAction, setBusyAction] = useState<'raw' | 'combined' | null>(null)
  const [confirmRetake, setConfirmRetake] = useState(false)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const aliveRef = useRef(true)

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  // Peserta yang online tetap ditampilkan walau fotonya gagal terkirim agar panelnya bisa ditandai.
  const keys = useMemo(() => {
    const present = new Set(photos.map((photo) => photo.participantKey))
    const ordered: string[] = []
    for (const participant of participants) {
      if (
        !ordered.includes(participant.key) &&
        (present.has(participant.key) || participant.online)
      ) {
        ordered.push(participant.key)
      }
    }
    for (const key of Array.from(present).sort()) {
      if (!ordered.includes(key)) ordered.push(key)
    }
    return ordered
  }, [photos, participants])

  const nameByKey = useMemo(() => {
    const map = new Map<string, string>()
    keys.forEach((key, index) => {
      const found = participants.find((participant) => participant.key === key)
      map.set(key, found?.displayName || `Peserta ${index + 1}`)
    })
    return map
  }, [keys, participants])

  const effectiveKey =
    selectedKey && keys.includes(selectedKey)
      ? selectedKey
      : keys.includes(selfKey)
        ? selfKey
        : (keys[0] ?? null)

  // Unduh semua foto privat sesi sekali saat komponen dipasang (atau sesi berganti).
  useEffect(() => {
    let cancelled = false
    const created: string[] = []
    setLoadState('loading')
    setLoadError(null)
    setImages(new Map())
    setObjectUrls(new Map())
    setPreviewUrl(null)

    if (photos.length === 0) {
      setLoadState('error')
      setLoadError('Tidak ada foto pada sesi ini.')
      return
    }

    void (async () => {
      const imageMap = new Map<string, HTMLImageElement>()
      const urlMap = new Map<string, string>()
      await Promise.all(
        photos.map(async (photo) => {
          try {
            const blob = await fetchPhotoBlob(photo.photoId, token)
            if (cancelled) return
            const url = URL.createObjectURL(blob)
            created.push(url)
            const image = await loadImage(url)
            if (cancelled) return
            if (image) {
              imageMap.set(assetKey(photo.participantKey, photo.shotIndex), image)
              urlMap.set(assetKey(photo.participantKey, photo.shotIndex), url)
            }
          } catch {
            // Foto gagal diunduh: panel akan memakai placeholder.
          }
        }),
      )
      if (cancelled) return
      if (imageMap.size === 0) {
        setLoadState('error')
        setLoadError(
          'Foto sesi ini tidak bisa diunduh. Periksa koneksi internetmu lalu muat ulang halaman.',
        )
        return
      }
      setImages(imageMap)
      setObjectUrls(urlMap)
      setLoadVersion((value) => value + 1)
      setLoadState('ready')
    })()

    return () => {
      cancelled = true
      for (const url of created) URL.revokeObjectURL(url)
    }
  }, [sessionId, token, photos])

  const splitPhotos = useMemo(
    () => buildSplitPhotos(keys, cells, images, nameByKey),
    [keys, cells, images, nameByKey],
  )

  const missingTiles = useMemo(() => {
    const map = new Map<string, string>()
    for (const key of keys) {
      const canvas = document.createElement('canvas')
      canvas.width = 600
      canvas.height = 450
      const ctx = canvas.getContext('2d')
      if (!ctx) continue
      drawMissingPanel(ctx, 0, 0, 600, 450, nameByKey.get(key) ?? '')
      map.set(key, canvas.toDataURL('image/jpeg', 0.9))
    }
    return map
  }, [keys, nameByKey])

  const individualPhotos = useMemo(() => {
    const map: Record<string, (string | null)[]> = {}
    for (const key of keys) {
      map[key] = Array.from(
        { length: cells },
        (_, shotIndex) => objectUrls.get(assetKey(key, shotIndex)) ?? missingTiles.get(key) ?? null,
      )
    }
    return map
  }, [keys, cells, objectUrls, missingTiles])

  const currentPhotos = useMemo(() => {
    if (isIndividualView) {
      return effectiveKey ? (individualPhotos[effectiveKey] ?? []) : []
    }
    return splitPhotos
  }, [isIndividualView, effectiveKey, individualPhotos, splitPhotos])

  const namesLabel = useMemo(() => {
    const names = keys.map((key) => nameByKey.get(key) ?? '').filter(Boolean)
    return names.length > 0 ? names.join(' & ') : 'Kita'
  }, [keys, nameByKey])

  const baseDoc = useMemo<EditorDoc>(
    () =>
      createInitialDoc({
        layoutId: config.layoutId,
        backgroundId: config.backgroundId,
        templateId: config.templateId,
        borderId: config.borderId,
        filterId: config.filterId,
        dynamic: {
          names: namesLabel,
          title: resolveEventTitle(config.eventKind, config.eventTitle) || 'foto kita',
          date: formatEventDate(config.eventDate),
          room: code,
        },
      }),
    [config, namesLabel, code],
  )

  // Pratinjau hasil memakai dokumen yang sama dengan editor.
  useEffect(() => {
    if (stage !== 'results') return
    if (loadState === 'loading') {
      setPreviewState('loading')
      return
    }
    if (loadState === 'error' || !currentPhotos.some(Boolean)) {
      setPreviewState('error')
      setPreviewError(
        loadState === 'error'
          ? (loadError ?? 'Foto tidak bisa dimuat.')
          : 'Belum ada foto yang bisa ditampilkan.',
      )
      return
    }
    let cancelled = false
    setPreviewState('loading')
    setPreviewError(null)
    void (async () => {
      try {
        const loaded = await Promise.all(
          currentPhotos.map((src) => (src ? loadImage(src) : Promise.resolve(null))),
        )
        if (cancelled) return
        const identity = isFilterIdentity(baseDoc)
        const filtered = loaded.map((image) => {
          if (!image) return null
          return identity ? image : applyFilterToImage(image, baseDoc, 1600)
        })
        const rendered = drawDocumentToCanvas(baseDoc, filtered, 1, null)
        if (cancelled) return
        setPreviewUrl(rendered.canvas.toDataURL('image/jpeg', 0.9))
        setPreviewState('ready')
      } catch {
        if (cancelled) return
        setPreviewState('error')
        setPreviewError(
          'Pratinjau gagal disusun. Kamu tetap bisa membuka editor atau mengunduh file.',
        )
      }
    })()
    return () => {
      cancelled = true
    }
  }, [stage, loadState, loadError, currentPhotos, baseDoc, loadVersion])

  const handleDownloadRawZip = async (): Promise<void> => {
    setActionError(null)
    setBusyAction('raw')
    try {
      const stamp = formatStamp()
      const entries: Record<string, Uint8Array> = {}
      for (const key of keys) {
        for (let shotIndex = 0; shotIndex < cells; shotIndex += 1) {
          const url = objectUrls.get(assetKey(key, shotIndex))
          if (!url) continue
          try {
            const blob = await (await fetch(url)).blob()
            const name = `barengbooth_${config.layoutId}_${stamp}_mentah-${filePart(
              nameByKey.get(key) ?? 'peserta',
            )}-${pad2(shotIndex + 1)}.jpg`
            entries[name] = new Uint8Array(await blob.arrayBuffer())
          } catch {
            // Lewati foto yang gagal dibaca.
          }
        }
      }
      if (Object.keys(entries).length === 0) {
        setActionError('Tidak ada foto mentah yang bisa diunduh dari sesi ini.')
        return
      }
      const zipped = zipSync(entries, { level: 0 })
      downloadBlob(
        new Blob([zipped as unknown as BlobPart], { type: 'application/zip' }),
        `barengbooth_${code}_${formatCompactDate(new Date())}_mentah.zip`,
      )
    } catch {
      setActionError('Gagal menyiapkan paket foto mentah. Coba lagi.')
    } finally {
      if (aliveRef.current) setBusyAction(null)
    }
  }

  const handleDownloadCombined = async (): Promise<void> => {
    setActionError(null)
    if (keys.length === 0) {
      setActionError('Tidak ada peserta dengan foto untuk digabung.')
      return
    }
    setBusyAction('combined')
    try {
      const columns = keys.length
      const rows = cells
      const tileWidth = 600
      const tileHeight = 450
      const gap = 8
      const pad = 16
      const canvas = document.createElement('canvas')
      canvas.width = pad * 2 + columns * tileWidth + (columns - 1) * gap
      canvas.height = pad * 2 + rows * tileHeight + (rows - 1) * gap
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('no canvas')
      ctx.fillStyle = '#fff8f0'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      for (let row = 0; row < rows; row += 1) {
        keys.forEach((key, column) => {
          const x = pad + column * (tileWidth + gap)
          const y = pad + row * (tileHeight + gap)
          const image = images.get(assetKey(key, row))
          if (image) {
            drawImageCover(ctx, image, x, y, tileWidth, tileHeight)
          } else {
            drawMissingPanel(ctx, x, y, tileWidth, tileHeight, nameByKey.get(key) ?? '')
          }
        })
      }
      const blob = await canvasToBlob(canvas, 'image/jpeg', 0.92)
      if (!blob) throw new Error('no blob')
      downloadBlob(blob, `barengbooth_${config.layoutId}_${formatStamp()}_gabungan.jpg`)
    } catch {
      setActionError('Gagal menyusun file gabungan. Coba lagi.')
    } finally {
      if (aliveRef.current) setBusyAction(null)
    }
  }

  const handleRetake = (): void => {
    setConfirmRetake(false)
    setActionError(null)
    const sent = onRetake()
    if (!sent) {
      setActionError('Koneksi room terputus. Tunggu tersambung lagi lalu coba ulangi sesi.')
    }
  }

  const handleEndRoom = (): void => {
    setConfirmEnd(false)
    setActionError(null)
    const sent = onEndRoom()
    if (!sent) {
      setActionError('Koneksi room terputus. Tunggu tersambung lagi lalu coba akhiri room.')
    }
  }

  if (stage === 'editor') {
    const storageKey = `room-${code}-${sessionId}${
      isIndividualView && effectiveKey ? `-${effectiveKey}` : ''
    }`
    return (
      <Editor
        key={storageKey}
        photos={currentPhotos}
        initialDoc={baseDoc}
        storageKey={storageKey}
        roomCode={code}
        headerEyebrow={`Room ${code}`}
        headerTitle={
          isIndividualView
            ? `Hias strip ${effectiveKey ? (nameByKey.get(effectiveKey) ?? 'peserta') : 'peserta'}`
            : 'Hias satu frame bersama'
        }
        backLabel="Kembali ke hasil"
        onBack={() => setStage('results')}
      />
    )
  }

  const ready = loadState === 'ready'

  return (
    <>
      <PageHeader
        compact
        eyebrow={`Room ${code} · Sesi selesai`}
        title="Hasil foto kalian sudah jadi"
        description="Semua foto sudah terkumpul di layar ini. Hias dengan frame, latar, filter, teks, dan stiker, atau unduh file mentahnya tanpa watermark."
      />

      <div className="container-page pt-5 pb-10 sm:pt-7">
        {actionError ? (
          <p
            role="alert"
            className="mb-5 flex items-start gap-2 rounded-sm border border-coral/40 bg-coral-soft/50 px-3.5 py-2.5 text-[13px] font-medium text-coral-deep"
          >
            <TriangleAlert
              size={16}
              strokeWidth={1.5}
              aria-hidden="true"
              className="mt-0.5 shrink-0"
            />
            {actionError}
          </p>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr] lg:items-start lg:gap-6">
          <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
            <div className="order-1 flex min-h-[170px] items-center justify-center rounded-lg border border-line bg-paper-deep/50 p-3 shadow-sticker sm:min-h-[280px] sm:p-6">
              {previewState === 'ready' && previewUrl ? (
                <img
                  src={previewUrl}
                  alt={`Pratinjau ${
                    isIndividualView ? 'strip peserta' : 'satu frame bersama'
                  } dengan layout ${layout.name}`}
                  className="max-h-[30vh] w-auto max-w-full rounded-sm shadow-sticker sm:max-h-[60vh] lg:max-h-[68vh]"
                />
              ) : previewState === 'error' ? (
                <div className="flex max-w-sm flex-col items-center gap-2 text-center" role="alert">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-coral-soft text-coral-deep">
                    <TriangleAlert size={20} strokeWidth={1.5} aria-hidden="true" />
                  </span>
                  <p className="font-display text-xl text-ink">Pratinjau belum bisa tampil</p>
                  <p className="text-[13px] leading-relaxed text-ink-soft">
                    {previewError ?? 'Coba muat ulang halaman untuk mengambil ulang foto sesi ini.'}
                  </p>
                </div>
              ) : (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex max-w-sm flex-col items-center gap-2 text-center"
                >
                  <p className="font-display text-xl text-ink">Menyusun hasil...</p>
                  <p className="text-[13px] leading-relaxed text-ink-soft">
                    {loadState === 'loading'
                      ? 'Mengunduh foto sesi dan menggabungkan panel.'
                      : 'Menerapkan frame dan filter dari room.'}
                  </p>
                </div>
              )}
            </div>

            {keys.length > 1 ? (
              <Card className="order-2">
                <h2 className="text-[15px] font-semibold text-ink">Susun hasil</h2>
                <p className="mt-0.5 text-[13px] text-ink-soft">
                  Pilih mau semua peserta tampil dalam satu frame atau tiap orang punya strip
                  sendiri.
                </p>
                <div
                  className="mt-3 grid gap-2 sm:grid-cols-2"
                  role="group"
                  aria-label="Pilih susunan hasil"
                >
                  {(['split', 'individual'] as const).map((mode) => {
                    const active = compositionView === mode
                    const Icon = mode === 'split' ? Users : User
                    return (
                      <button
                        key={mode}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setCompositionView(mode)
                          setPreviewError(null)
                        }}
                        className={cn(
                          'flex min-h-11 flex-col items-start gap-1 rounded-md border-2 p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
                          active
                            ? 'border-ink bg-coral-soft text-ink'
                            : 'border-line bg-surface text-ink hover:border-ink/40 hover:bg-paper',
                        )}
                      >
                        <span className="flex items-center gap-2 text-[13px] font-semibold">
                          <Icon size={17} strokeWidth={1.5} aria-hidden="true" />
                          {COMPOSITION_META[mode].label}
                        </span>
                        <span className="text-[12px] leading-relaxed text-ink-soft">
                          {COMPOSITION_META[mode].short}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </Card>
            ) : null}

            {isIndividualView && keys.length > 1 ? (
              <Card className="order-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[15px] font-semibold text-ink">Tampilkan milik</h2>
                    <p className="mt-0.5 text-[13px] text-ink-soft">
                      Pilih peserta yang mau dilihat dan diedit. Hasil gabungan tetap bisa diunduh.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Pilih peserta">
                    {keys.map((key) => {
                      const active = key === effectiveKey
                      const name = nameByKey.get(key) ?? 'Peserta'
                      return (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setSelectedKey(key)
                            setPreviewError(null)
                          }}
                          className={cn(
                            'inline-flex h-11 items-center gap-1.5 rounded-md border-2 px-4 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
                            active
                              ? 'border-ink bg-coral-soft text-ink'
                              : 'border-line bg-surface text-ink-soft hover:border-ink/40 hover:bg-paper',
                          )}
                        >
                          {active ? <Check size={15} strokeWidth={1.5} aria-hidden="true" /> : null}
                          {name}
                          {key === selfKey ? ' (kamu)' : ''}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </Card>
            ) : null}
          </div>

          <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-5">
            <Card className="order-3 lg:order-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-coral-deep">
                Langkah 2 · Setelah foto
              </p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight text-ink">
                Hias atau unduh hasil
              </h2>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                {isIndividualView
                  ? 'Strip peserta yang dipilih dipakai di editor. Kamu tetap bisa mengunduh gabungan grid semua peserta.'
                  : 'Editor memakai satu frame berisi semua peserta yang tampil berdampingan di tiap sel.'}
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <Button
                  size="lg"
                  className="w-full"
                  onClick={() => setStage('editor')}
                  disabled={!ready || !currentPhotos.some(Boolean)}
                >
                  <Pencil size={17} strokeWidth={1.5} aria-hidden="true" />
                  Edit & unduh
                </Button>
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={() => void handleDownloadRawZip()}
                  disabled={!ready || busyAction !== null}
                >
                  <Download size={17} strokeWidth={1.5} aria-hidden="true" />
                  {busyAction === 'raw'
                    ? 'Menyiapkan ZIP...'
                    : `Unduh semua foto mentah (${photos.length})`}
                </Button>
                {isIndividualView ? (
                  <Button
                    variant="secondary"
                    className="w-full"
                    onClick={() => void handleDownloadCombined()}
                    disabled={!ready || busyAction !== null}
                  >
                    <Download size={17} strokeWidth={1.5} aria-hidden="true" />
                    {busyAction === 'combined' ? 'Menyusun grid...' : 'Unduh gabungan grid (JPG)'}
                  </Button>
                ) : null}
              </div>
              {!ready && loadState !== 'error' ? (
                <p className="mt-3 text-[12px] text-ink-soft" role="status">
                  Tombol aktif setelah semua foto selesai dimuat.
                </p>
              ) : null}
            </Card>

            <Card className="order-4 lg:order-2">
              <h2 className="text-[15px] font-semibold text-ink">Foto sesi ini</h2>
              <ul className="mt-3 flex flex-col gap-2">
                {keys.length === 0 ? (
                  <li className="text-[13px] text-ink-soft">
                    Belum ada data peserta pada sesi ini.
                  </li>
                ) : (
                  keys.map((key, index) => {
                    const received = photos.filter((photo) => photo.participantKey === key).length
                    const missing = Math.max(0, cells - received)
                    return (
                      <li
                        key={key}
                        className="flex items-center justify-between gap-3 rounded-md border border-line bg-paper/70 px-3 py-2.5 text-[13px]"
                      >
                        <span className="min-w-0 truncate font-medium text-ink">
                          {nameByKey.get(key) ?? `Peserta ${index + 1}`}
                          <span className="ml-1.5 text-[11px] font-medium text-ink-soft">
                            {key === selfKey ? '(kamu)' : ''}
                          </span>
                        </span>
                        <span
                          className={cn(
                            'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold',
                            missing > 0
                              ? 'bg-coral-soft text-coral-deep'
                              : 'bg-mint-soft text-mint-deep',
                          )}
                        >
                          {received}/{cells} foto{missing > 0 ? `, ${missing} hilang` : ''}
                        </span>
                      </li>
                    )
                  })
                )}
              </ul>
              {keys.some(
                (key) => photos.filter((photo) => photo.participantKey === key).length < cells,
              ) ? (
                <p className="mt-3 text-[12px] leading-relaxed text-ink-soft">
                  Panel yang fotonya tidak terkirim ditandai di hasil dan tetap menjaga susunan
                  strip.
                </p>
              ) : null}
            </Card>

            <Card className="order-5 lg:order-3">
              <h2 className="text-[15px] font-semibold text-ink">Sesi berikutnya</h2>
              {isHost ? (
                <>
                  <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                    Ulangi sesi untuk mengambil jepretan baru dengan pengaturan room yang sama.
                    Hasil lama tetap tersimpan sebagai sesi sebelumnya.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => setConfirmRetake(true)}>
                      <RotateCcw size={16} strokeWidth={1.5} aria-hidden="true" />
                      Ulangi sesi
                    </Button>
                    <Button variant="ghost" onClick={() => setConfirmEnd(true)}>
                      Akhiri room
                    </Button>
                  </div>
                </>
              ) : (
                <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                  Kamu bisa mengedit dan mengunduh hasil sekarang. Tunggu host bila ingin mengulang
                  sesi dengan jepretan baru.
                </p>
              )}
            </Card>

            <div className="order-6 rounded-md border border-dashed border-line bg-paper/70 px-4 py-3 text-[12px] leading-relaxed text-ink-soft">
              File mentah disimpan sementara untuk sesi ini dan dihapus otomatis setelah 7 hari.
              Unduhan dari halaman ini tersimpan di perangkatmu.
            </div>
          </div>
        </div>

        <ConfirmDialog
          open={confirmRetake}
          title="Ulangi sesi foto?"
          description="Semua peserta akan masuk ke sesi baru dengan pengaturan yang sama. Hasil sesi ini tetap tersimpan di riwayat room."
          confirmLabel="Ya, ulangi sesi"
          cancelLabel="Belum sekarang"
          tone="primary"
          onCancel={() => setConfirmRetake(false)}
          onConfirm={handleRetake}
        />
        <ConfirmDialog
          open={confirmEnd}
          title="Akhiri room ini?"
          description="Room ditutup untuk semua peserta dan kode ini tidak bisa dipakai lagi. Unduh hasil yang kamu inginkan sebelum melanjutkan."
          confirmLabel="Ya, akhiri room"
          onCancel={() => setConfirmEnd(false)}
          onConfirm={handleEndRoom}
        />
      </div>
    </>
  )
}
