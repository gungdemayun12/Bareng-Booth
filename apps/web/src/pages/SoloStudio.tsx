import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Camera,
  CameraOff,
  Check,
  ImagePlus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react'
import { LIMITS, LAYOUTS, getLayoutById, type LayoutId } from '@barengbooth/shared'
import { Button } from '@/components/Button'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { SelectField } from '@/components/Field'
import { Editor } from '@/components/editor/Editor'
import { cn } from '@/lib/cn'
import { playChime, playShutter, playTick } from '@/lib/audio'
import { captureVideoFrame, loadImage } from '@/lib/image'
import { createInitialDoc } from '@/lib/editor/defaults'
import { clearEditorState } from '@/lib/editor/storage'
import { FILTER_LIST, getTemplate } from '@/lib/editor/catalog'
import {
  DEFAULT_SOLO_CONFIG,
  clearSoloSession,
  loadSoloSession,
  normalizeShots,
  saveSoloSession,
  type SoloConfig,
} from '@/lib/soloSession'
import { useCamera } from '@/lib/useCamera'
import { usePageTitle } from '@/lib/usePageTitle'

type Stage = 'setup' | 'capture' | 'review' | 'editor'

const STAGE_LABELS = ['Atur', 'Jepret', 'Pilih frame'] as const

const delay = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Gagal membaca file.'))
    reader.readAsDataURL(file)
  })
}

async function fileToShot(file: File): Promise<string | null> {
  try {
    const dataUrl = await readFileAsDataUrl(file)
    const image = await loadImage(dataUrl)
    if (!image) return null
    const scale = Math.min(1, LIMITS.CAPTURE_MAX_EDGE / Math.max(image.width, image.height))
    const width = Math.max(1, Math.round(image.width * scale))
    const height = Math.max(1, Math.round(image.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(image, 0, 0, width, height)
    return canvas.toDataURL('image/jpeg', LIMITS.SHOT_JPEG_QUALITY)
  } catch {
    return null
  }
}

function LayoutGlyph({ layoutId }: { layoutId: LayoutId }) {
  const layout = getLayoutById(layoutId)
  return (
    <span
      aria-hidden="true"
      className="grid h-9 w-9 shrink-0 gap-[3px] rounded-md border border-ink/25 bg-ink/5 p-1"
      style={{
        gridTemplateColumns: `repeat(${layout.cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${layout.rows}, minmax(0, 1fr))`,
      }}
    >
      {Array.from({ length: layout.cells }, (_, index) => (
        <span key={index} className="rounded-[2px] bg-ink/35" />
      ))}
    </span>
  )
}

function StageRail({ current }: { current: 0 | 1 | 2 }) {
  return (
    <ol aria-label="Tahap studio solo" className="flex flex-wrap items-center gap-1.5">
      {STAGE_LABELS.map((label, index) => {
        const active = index === current
        const done = index < current
        return (
          <li
            key={label}
            aria-current={active ? 'step' : undefined}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-bold ${
              active
                ? 'border-coral bg-coral text-on-accent'
                : done
                  ? 'border-coral/50 text-coral-deep'
                  : 'border-line text-ink-soft'
            }`}
          >
            <span
              aria-hidden="true"
              className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] tabular-nums ${
                active ? 'bg-on-accent text-coral' : 'bg-white/10 text-ink'
              }`}
            >
              {done ? <Check size={12} strokeWidth={2.5} /> : index + 1}
            </span>
            {label}
          </li>
        )
      })}
    </ol>
  )
}

export function SoloStudio() {
  usePageTitle('Studio solo')

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const camera = useCamera(videoRef)
  const cameraStart = camera.start

  const [stage, setStage] = useState<Stage>('setup')
  const [searchParams] = useSearchParams()
  const presetTemplate = getTemplate(searchParams.get('template'))
  const presetTemplateId = presetTemplate ? presetTemplate.id : null
  const presetLayout = LAYOUTS.find((item) => item.id === searchParams.get('layout')) ?? null
  const hasPreset = Boolean(presetTemplateId || presetLayout)

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [stage])
  const [config, setConfig] = useState<SoloConfig>(() =>
    presetLayout ? { ...DEFAULT_SOLO_CONFIG, layoutId: presetLayout.id } : DEFAULT_SOLO_CONFIG,
  )
  const [shots, setShots] = useState<(string | null)[]>([])
  const [countdown, setCountdown] = useState<number | null>(null)
  const [breakCount, setBreakCount] = useState<number | null>(null)
  const [flash, setFlash] = useState(false)
  const [capturing, setCapturing] = useState(false)
  const [captureIndex, setCaptureIndex] = useState(1)
  const [uploading, setUploading] = useState(false)
  const [notice, setNotice] = useState<string | null>(() => {
    if (presetTemplate) {
      return `Frame ${presetTemplate.name} sudah dipilih. Mulai jepret atau unggah foto untuk memakainya.`
    }
    if (presetLayout) {
      return `Layout ${presetLayout.name} sudah dipilih. Mulai jepret atau unggah foto untuk memakainya.`
    }
    return null
  })
  const [soloError, setSoloError] = useState<string | null>(null)
  const [confirmNew, setConfirmNew] = useState(false)
  const [hydrated, setHydrated] = useState(false)

  const uploadInputRef = useRef<HTMLInputElement | null>(null)
  const uploadTargetRef = useRef<number | null>(null)
  const cancelRef = useRef(false)
  const runIdRef = useRef(0)
  const configRef = useRef(config)
  configRef.current = config
  const shotsRef = useRef(shots)
  shotsRef.current = shots

  const layout = getLayoutById(config.layoutId)
  const cells = layout.cells
  const isCapturing = stage === 'capture'

  // Nyalakan kamera sekali saat studio dibuka supaya pratinjau langsung hidup.
  useEffect(() => {
    void cameraStart()
  }, [cameraStart])

  // Muat sesi solo terakhir dari IndexedDB (foto + preferensi).
  useEffect(() => {
    if (hasPreset) {
      setHydrated(true)
      return
    }
    let alive = true
    loadSoloSession()
      .then((saved) => {
        if (!alive || !saved) return
        setConfig(saved.config)
        configRef.current = saved.config
        const restored = normalizeShots(saved.shots, saved.config.layoutId)
        if (restored.some(Boolean)) {
          shotsRef.current = restored
          setShots(restored)
          setStage('review')
          setNotice('Sesi terakhir dimuat dari perangkat ini.')
        }
      })
      .finally(() => {
        if (alive) setHydrated(true)
      })
    return () => {
      alive = false
    }
  }, [hasPreset])

  // Simpan sesi setiap foto atau pengaturan berubah.
  useEffect(() => {
    if (!hydrated) return
    if (stage === 'setup' && !shots.some(Boolean)) return
    const timer = window.setTimeout(() => {
      void saveSoloSession(config, shots)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [hydrated, config, shots, stage])

  const stopCamera = camera.stop

  // Hentikan kamera saat pindah ke review/editor; batalkan timer bila unmount.
  useEffect(() => {
    if (stage === 'review' || stage === 'editor') stopCamera()
  }, [stage, stopCamera])

  useEffect(() => {
    return () => {
      cancelRef.current = true
      runIdRef.current += 1
    }
  }, [])

  const runCapture = useCallback(
    async (startingShots: (string | null)[], singleIndex: number | null): Promise<void> => {
      const runId = runIdRef.current + 1
      runIdRef.current = runId
      const cfg = configRef.current
      const layoutCells = getLayoutById(cfg.layoutId).cells
      cancelRef.current = false
      setCapturing(true)
      setSoloError(null)
      setNotice(null)
      const results = Array.from(
        { length: layoutCells },
        (_, index) => startingShots[index] ?? null,
      )
      const order =
        singleIndex === null
          ? Array.from({ length: layoutCells }, (_, index) => index)
          : [singleIndex]
      try {
        for (let step = 0; step < order.length; step += 1) {
          const index = order[step] ?? 0
          setCaptureIndex(index + 1)
          for (let tick = cfg.countdownSeconds; tick > 0; tick -= 1) {
            if (cancelRef.current || runId !== runIdRef.current) return
            setCountdown(tick)
            playTick(cfg.sound)
            await delay(1000)
          }
          if (cancelRef.current || runId !== runIdRef.current) return
          setCountdown(0)
          playShutter(cfg.sound)
          setFlash(true)
          window.setTimeout(() => setFlash(false), 140)
          const video = videoRef.current
          const frame = video
            ? captureVideoFrame(video, {
                maxEdge: LIMITS.CAPTURE_MAX_EDGE,
                mirror: cfg.mirror,
                quality: LIMITS.SHOT_JPEG_QUALITY,
              })
            : null
          if (!frame) {
            setCapturing(false)
            setCountdown(null)
            setBreakCount(null)
            setSoloError('Gagal mengambil gambar dari kamera. Coba lagi atau unggah foto.')
            setStage(singleIndex === null && !results.some(Boolean) ? 'setup' : 'review')
            return
          }
          results[index] = frame
          const snapshot = [...results]
          shotsRef.current = snapshot
          setShots(snapshot)
          await delay(380)
          if (cancelRef.current || runId !== runIdRef.current) return
          setCountdown(null)
          if (step < order.length - 1) {
            for (let rest = cfg.intervalSeconds; rest > 0; rest -= 1) {
              if (cancelRef.current || runId !== runIdRef.current) return
              setBreakCount(rest)
              await delay(1000)
            }
            if (cancelRef.current || runId !== runIdRef.current) return
            setBreakCount(null)
          }
        }
        if (cancelRef.current || runId !== runIdRef.current) return
        playChime(cfg.sound)
        setNotice(
          singleIndex === null
            ? 'Semua jepretan siap. Cek dulu, lalu lanjut pilih frame.'
            : `Jepretan ${singleIndex + 1} sudah diganti.`,
        )
        setStage('review')
      } finally {
        if (runId === runIdRef.current) {
          setCapturing(false)
          setCountdown(null)
          setBreakCount(null)
          setFlash(false)
        }
      }
    },
    [],
  )

  const cancelCapture = (): void => {
    cancelRef.current = true
    runIdRef.current += 1
    setCapturing(false)
    setCountdown(null)
    setBreakCount(null)
    setFlash(false)
    const current = shotsRef.current
    setStage(current.some(Boolean) ? 'review' : 'setup')
  }

  const startSession = async (): Promise<void> => {
    if (capturing) return
    setNotice(null)
    setSoloError(null)
    const live = camera.status === 'live' ? true : await camera.start()
    if (!live) return
    const base = Array.from({ length: cells }, () => null)
    shotsRef.current = base
    setShots(base)
    setStage('capture')
    await runCapture(base, null)
  }

  const waitForVideo = async (): Promise<boolean> => {
    for (let attempt = 0; attempt < 24; attempt += 1) {
      if (videoRef.current) return true
      await delay(25)
    }
    return Boolean(videoRef.current)
  }

  const retakeShot = async (index: number): Promise<void> => {
    if (capturing) return
    setNotice(null)
    setSoloError(null)
    setStage('capture')
    const ready = await waitForVideo()
    if (!ready) {
      setStage('review')
      setSoloError('Layar kamera belum siap. Coba lagi atau unggah foto dari galeri.')
      return
    }
    const live = camera.status === 'live' ? true : await camera.start()
    if (!live) {
      setStage('review')
      setSoloError(
        'Kamera tidak bisa dinyalakan. Periksa izin kamera atau unggah foto dari galeri.',
      )
      return
    }
    await runCapture(shotsRef.current, index)
  }

  const openUpload = (target: number | null): void => {
    uploadTargetRef.current = target
    const input = uploadInputRef.current
    if (!input) return
    input.value = ''
    input.click()
  }

  const handleUploadFiles = async (fileList: FileList, target: number | null): Promise<void> => {
    const list = Array.from(fileList)
    if (list.length === 0) return
    const allowed = ['image/jpeg', 'image/png', 'image/webp']
    const valid = list.filter(
      (file) => allowed.includes(file.type) && file.size <= 10 * 1024 * 1024,
    )
    setSoloError(null)
    setNotice(null)
    if (valid.length === 0) {
      setSoloError('Format harus JPG, PNG, atau WebP dengan ukuran maksimal 10 MB per file.')
      return
    }
    if (valid.length < list.length) {
      setSoloError(
        `${list.length - valid.length} file dilewati karena format atau ukurannya tidak didukung.`,
      )
    }
    setUploading(true)
    try {
      const converted: string[] = []
      for (const file of valid) {
        const result = await fileToShot(file)
        if (result) converted.push(result)
      }
      if (converted.length === 0) {
        setSoloError('Gambar tidak bisa dibaca. Coba file lain.')
        return
      }
      const current = Array.from({ length: cells }, (_, index) => shotsRef.current[index] ?? null)
      if (target !== null) {
        current[Math.min(Math.max(target, 0), cells - 1)] = converted[0] ?? null
      } else {
        let cursor = 0
        for (let index = 0; index < current.length && cursor < converted.length; index += 1) {
          if (!current[index]) {
            current[index] = converted[cursor] ?? null
            cursor += 1
          }
        }
        if (cursor === 0) {
          for (let index = 0; index < current.length && cursor < converted.length; index += 1) {
            current[index] = converted[cursor] ?? null
            cursor += 1
          }
        }
      }
      shotsRef.current = current
      setShots(current)
      setNotice(
        target !== null
          ? `Slot ${target + 1} diisi dari file.`
          : `${converted.length} foto dimuat dari perangkat.`,
      )
      if (stage === 'setup') setStage('review')
    } catch {
      setSoloError('Gagal memproses file gambar. Coba file lain.')
    } finally {
      setUploading(false)
    }
  }

  const deleteShot = (index: number): void => {
    const next = shotsRef.current.map((shot, slot) => (slot === index ? null : shot))
    shotsRef.current = next
    setShots(next)
    setNotice(`Jepretan ${index + 1} dihapus. Slot itu bisa diisi ulang.`)
  }

  const advanceToEditor = (): void => {
    setStage('editor')
  }

  const performStartNew = (): void => {
    cancelRef.current = true
    runIdRef.current += 1
    setCapturing(false)
    setCountdown(null)
    setBreakCount(null)
    setFlash(false)
    shotsRef.current = []
    setShots([])
    setNotice(null)
    setSoloError(null)
    setConfirmNew(false)
    setStage('setup')
    void clearSoloSession()
    void clearEditorState('solo')
  }

  const editorInitialDoc = useMemo(
    () =>
      createInitialDoc({
        layoutId: config.layoutId,
        templateId: presetTemplateId,
        filterId: config.filterId,
        dynamic: { names: 'Kamu', title: 'foto solo', room: '' },
      }),
    [config.layoutId, config.filterId, presetTemplateId],
  )

  const filledCount = shots.filter(Boolean).length
  const allFilled = filledCount === cells && cells > 0
  const missingCount = cells - filledCount
  const layoutLocked = isCapturing || shots.some(Boolean)

  return (
    <div className="booth-stage min-h-[calc(100vh-4rem)] bg-paper pb-20 text-ink">
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={stage !== 'review'}
        className="sr-only"
        aria-label="Unggah foto dari perangkat"
        onChange={(event) => {
          const files = event.target.files
          const target = uploadTargetRef.current
          uploadTargetRef.current = null
          if (files && files.length > 0) void handleUploadFiles(files, target)
          event.target.value = ''
        }}
      />

      {stage === 'editor' ? (
        <Editor
          photos={shots}
          initialDoc={editorInitialDoc}
          storageKey="solo"
          skipRestore={hasPreset}
          headerEyebrow="Studio solo"
          headerTitle="Editor foto"
          backLabel="Kembali ke jepretan"
          onBack={() => setStage('review')}
          guided
        />
      ) : stage === 'review' ? (
        <div className="container-fun pt-6 sm:pt-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-[40ch]">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-coral-deep">
                Studio solo
              </p>
              <h1 className="mt-2 font-sans text-[2rem] font-extrabold uppercase leading-[0.95] tracking-[-0.02em] text-ink sm:text-[2.6rem]">
                Cek jepretan
              </h1>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
                Ulangi satu slot kalau kurang pas, atau unggah dari galeri. Setelah lengkap, lanjut
                pilih frame.
              </p>
            </div>
            <StageRail current={2} />
          </div>

          {notice ? (
            <p
              role="status"
              className="mt-5 rounded-xl border border-mint/40 bg-mint-soft px-4 py-3 text-[13px] font-medium text-mint-deep"
            >
              {notice}
            </p>
          ) : null}
          {soloError ? (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-danger/50 bg-danger/10 px-4 py-3 text-[13px] font-medium text-danger-deep"
            >
              {soloError}
            </p>
          ) : null}

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
            {Array.from({ length: cells }, (_, index) => {
              const shot = shots[index] ?? null
              return (
                <article
                  key={index}
                  className="flex flex-col rounded-[22px] border border-white/10 bg-surface p-2.5 sm:p-3"
                >
                  <div className="flex items-center justify-between gap-2 px-1 pb-2">
                    <h2 className="text-[13px] font-bold text-ink">Jepretan {index + 1}</h2>
                    {shot ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-mint-deep">
                        <Check size={13} strokeWidth={2} aria-hidden="true" />
                        Terisi
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-ink-soft">Kosong</span>
                    )}
                  </div>
                  {shot ? (
                    <img
                      src={shot}
                      alt={`Jepretan ke-${index + 1}`}
                      className="aspect-[4/3] w-full rounded-xl border border-line bg-paper-deep object-cover"
                    />
                  ) : (
                    <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line bg-paper/60 px-2 text-center">
                      <span className="text-sm font-semibold text-ink">Slot kosong</span>
                      <span className="text-[11px] leading-snug text-ink-soft">
                        Ambil ulang atau unggah file
                      </span>
                    </div>
                  )}
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <Button
                      variant={shot ? 'secondary' : 'primary'}
                      size="sm"
                      className="px-3"
                      onClick={() => void retakeShot(index)}
                      disabled={capturing || uploading}
                    >
                      <Camera size={15} strokeWidth={1.75} aria-hidden="true" />
                      {shot ? 'Ulangi' : 'Ambil'}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="px-3"
                      onClick={() => openUpload(index)}
                      disabled={capturing || uploading}
                    >
                      <ImagePlus size={15} strokeWidth={1.75} aria-hidden="true" />
                      Unggah
                    </Button>
                    {shot ? (
                      <button
                        type="button"
                        aria-label={`Hapus jepretan ${index + 1}`}
                        onClick={() => deleteShot(index)}
                        disabled={capturing || uploading}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-md border-2 border-line text-ink-soft transition-colors hover:border-danger/60 hover:bg-danger/10 hover:text-danger-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </article>
              )
            })}
          </div>

          <div className="mt-6 flex flex-col gap-4 rounded-[24px] border border-white/10 bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div>
              <p className="text-[15px] font-bold text-ink">
                {allFilled
                  ? `${cells} dari ${cells} jepretan siap dihias`
                  : `Masih ada ${missingCount} slot kosong`}
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                {allFilled
                  ? 'Lanjut untuk memilih frame, filter, stiker, teks, video, lalu unduh.'
                  : 'Isi semua slot dengan mengambil foto atau mengunggah file supaya layout tetap rapi.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="ghost" size="md" onClick={() => setConfirmNew(true)}>
                <RotateCcw size={17} strokeWidth={1.5} aria-hidden="true" />
                Mulai baru
              </Button>
              <Button size="lg" onClick={advanceToEditor} disabled={!allFilled}>
                {allFilled ? 'Lanjut pilih frame' : 'Lengkapi dulu'}
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="container-fun pt-6 sm:pt-8">
          {stage === 'capture' ? (
            <div className="mx-auto mb-4 flex max-w-2xl flex-col gap-1">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-coral-deep">
                Studio solo · sesi berjalan
              </p>
              <h1 className="font-sans text-2xl font-extrabold uppercase leading-tight tracking-[-0.01em] text-ink">
                Jepretan {Math.min(captureIndex, cells)} dari {cells}
              </h1>
            </div>
          ) : (
            <header className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-[40ch]">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-coral-deep">
                  Studio solo
                </p>
                <h1 className="mt-2 font-sans text-[2rem] font-extrabold uppercase leading-[0.95] tracking-[-0.02em] text-ink sm:text-[2.75rem]">
                  Bilik foto di browser
                </h1>
                <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
                  Pilih layout, atur kamera, lalu jepret. Semua diproses di perangkatmu: tanpa
                  watermark, tanpa akun, dan tanpa antre.
                </p>
              </div>
              <StageRail current={0} />
            </header>
          )}

          {notice ? (
            <p
              role="status"
              className="mt-5 rounded-xl border border-mint/40 bg-mint-soft px-4 py-3 text-[13px] font-medium text-mint-deep"
            >
              {notice}
            </p>
          ) : null}
          {soloError ? (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-danger/50 bg-danger/10 px-4 py-3 text-[13px] font-medium text-danger-deep"
            >
              {soloError}
            </p>
          ) : null}

          <div
            className={cn(
              'mt-6 grid gap-5',
              stage === 'capture'
                ? 'mx-auto max-w-2xl'
                : 'lg:grid-cols-[1.05fr_0.95fr] lg:items-start',
            )}
          >
            <div className="flex min-w-0 flex-col gap-4">
              <div
                className={cn(
                  'overflow-hidden rounded-[24px] border-2 bg-[#07060a] shadow-[0_18px_44px_-24px_rgba(0,0,0,0.95)]',
                  stage === 'capture' ? 'border-coral/60' : 'border-white/10',
                )}
              >
                <div
                  className={cn(
                    'relative w-full',
                    stage === 'capture'
                      ? 'aspect-[4/5] max-h-[62vh] sm:aspect-[4/3]'
                      : 'aspect-[4/3] sm:aspect-video',
                    camera.status !== 'live' && 'min-h-[300px] sm:min-h-[360px]',
                  )}
                >
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    aria-label="Pratinjau kamera"
                    className={cn(
                      'h-full w-full object-cover transition-opacity duration-200 motion-reduce:transition-none',
                      config.mirror && 'scale-x-[-1]',
                      camera.status === 'live' ? 'opacity-100' : 'opacity-0',
                    )}
                  />

                  <div
                    aria-hidden="true"
                    className={cn(
                      'pointer-events-none absolute inset-0 bg-white transition-opacity duration-150 motion-reduce:transition-none',
                      flash ? 'opacity-95' : 'opacity-0',
                    )}
                  />

                  {isCapturing ? (
                    <div
                      role="status"
                      aria-live="assertive"
                      className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-[#07060a]/55 px-4 text-center text-white"
                    >
                      {countdown !== null ? (
                        <>
                          <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#c8ff3d]">
                            Jepretan {captureIndex} dari {cells}
                          </p>
                          <span
                            key={`${captureIndex}-${countdown}`}
                            className="ff-pop mt-2 font-sans text-[6rem] font-extrabold leading-none text-[#c8ff3d] drop-shadow-[0_4px_0_rgba(0,0,0,0.45)] sm:text-[8rem]"
                          >
                            {countdown === 0 ? 'Jepret' : countdown}
                          </span>
                        </>
                      ) : breakCount !== null ? (
                        <>
                          <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#c8ff3d]">
                            Jeda
                          </p>
                          <p className="mt-2 font-sans text-3xl font-extrabold uppercase text-white sm:text-4xl">
                            Siap-siap, {breakCount} detik lagi
                          </p>
                        </>
                      ) : (
                        <p className="font-sans text-2xl font-extrabold uppercase text-white">
                          Menyiapkan kamera
                        </p>
                      )}
                    </div>
                  ) : null}

                  {!isCapturing && camera.status !== 'live' ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center text-ink">
                      <span className="flex h-14 w-14 items-center justify-center rounded-full border border-white/20 bg-white/5">
                        {camera.status === 'blocked' ||
                        camera.status === 'unsupported' ||
                        camera.status === 'error' ? (
                          <CameraOff size={24} strokeWidth={1.5} aria-hidden="true" />
                        ) : (
                          <Camera size={24} strokeWidth={1.5} aria-hidden="true" />
                        )}
                      </span>
                      <div>
                        <p className="font-sans text-xl font-extrabold uppercase">
                          {camera.status === 'starting'
                            ? 'Menyalakan kamera...'
                            : 'Kamera belum menyala'}
                        </p>
                        <p className="mx-auto mt-1 max-w-[42ch] text-[13px] leading-relaxed text-ink-soft">
                          {camera.message ??
                            'Kami butuh izin kamera untuk pratinjau. Tidak ada rekaman yang dikirim ke mana pun.'}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <Button
                          variant="secondary"
                          size="md"
                          onClick={() => void camera.start()}
                          disabled={camera.status === 'starting'}
                        >
                          {camera.status === 'starting'
                            ? 'Menyalakan...'
                            : camera.status === 'idle'
                              ? 'Nyalakan kamera'
                              : 'Coba lagi'}
                        </Button>
                        <Button
                          variant="ghost"
                          size="md"
                          onClick={() => openUpload(null)}
                          disabled={uploading}
                        >
                          <ImagePlus size={17} strokeWidth={1.5} aria-hidden="true" />
                          Unggah foto
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-col gap-3 bg-surface p-3 sm:p-4">
                  {isCapturing ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        {Array.from({ length: cells }, (_, index) => {
                          const shot = shots[index]
                          const active = captureIndex === index + 1 && countdown !== null
                          return (
                            <div
                              key={index}
                              className={cn(
                                'relative h-14 w-20 overflow-hidden rounded-lg border-2 bg-paper-deep',
                                shot
                                  ? 'border-mint'
                                  : active
                                    ? 'border-coral'
                                    : 'border-dashed border-line',
                              )}
                            >
                              {shot ? (
                                <img
                                  src={shot}
                                  alt={`Jepretan ke-${index + 1} tersimpan`}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <span className="flex h-full w-full items-center justify-center text-[11px] font-bold text-ink-soft">
                                  {index + 1}
                                </span>
                              )}
                            </div>
                          )
                        })}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[13px] text-ink-soft" role="status" aria-live="polite">
                          {countdown !== null
                            ? `Bersiap, jepretan ${captureIndex} dari ${cells} dalam ${countdown === 0 ? 'sekarang' : `${countdown} detik`}.`
                            : breakCount !== null
                              ? `Jeda ${breakCount} detik sebelum jepretan berikutnya.`
                              : `Menyiapkan jepretan ${captureIndex} dari ${cells}.`}
                        </p>
                        <Button variant="secondary" size="sm" onClick={cancelCapture}>
                          Batalkan sesi
                        </Button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                        <Button
                          size="lg"
                          className="w-full sm:w-auto"
                          onClick={() => void startSession()}
                          disabled={camera.status === 'starting' || uploading}
                        >
                          <Camera size={18} strokeWidth={1.75} aria-hidden="true" />
                          {camera.status === 'starting'
                            ? 'Menyiapkan...'
                            : `Mulai sekarang (${cells} foto)`}
                        </Button>
                        <Button
                          variant="secondary"
                          size="lg"
                          className="w-full sm:w-auto"
                          onClick={() => openUpload(null)}
                          disabled={uploading || camera.status === 'starting'}
                        >
                          <ImagePlus size={18} strokeWidth={1.75} aria-hidden="true" />
                          {uploading ? 'Memuat foto...' : 'Unggah foto'}
                        </Button>
                        {camera.status === 'live' && camera.devices.length > 1 ? (
                          <div className="flex items-center gap-2 sm:ml-auto">
                            <label
                              htmlFor="solo-camera-select"
                              className="text-[13px] font-semibold text-ink-soft"
                            >
                              Kamera
                            </label>
                            <select
                              id="solo-camera-select"
                              value={camera.deviceId ?? ''}
                              onChange={(event) => {
                                if (event.target.value) void camera.selectDevice(event.target.value)
                              }}
                              className="h-11 max-w-[190px] rounded-md border-2 border-field bg-surface px-2 text-sm text-ink focus:border-coral focus:outline-none"
                            >
                              {camera.devices.map((device, index) => (
                                <option key={device.deviceId} value={device.deviceId}>
                                  {device.label || `Kamera ${index + 1}`}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : null}
                      </div>
                      <p className="text-[12px] leading-relaxed text-ink-soft">
                        Kamera hanya hidup di tab ini. Tekan <strong>Mulai sekarang</strong> untuk
                        menjepret {cells} foto otomatis dengan jeda {config.intervalSeconds} detik.
                      </p>
                    </>
                  )}
                </div>
              </div>

              {stage === 'setup' ? (
                <div className="rounded-[20px] border border-dashed border-line bg-surface/60 px-4 py-3.5 text-[13px] leading-relaxed text-ink-soft">
                  Belum ada kamera atau izinnya diblokir? Tombol <strong>Unggah foto</strong>{' '}
                  memakai file JPG, PNG, atau WebP dari galeri (maksimal 10 MB per file) dan tetap
                  diproses di perangkatmu.
                </div>
              ) : null}
            </div>

            {stage === 'setup' ? (
              <aside className="flex min-w-0 flex-col gap-4">
                <section className="rounded-[24px] border border-white/10 bg-surface p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-sans text-lg font-extrabold uppercase tracking-[-0.01em] text-ink">
                      Layout
                    </h2>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1.5 text-[11px] font-bold text-ink-soft">
                      {layout.name} · {cells} foto
                    </span>
                  </div>
                  <div
                    role="group"
                    aria-label="Pilih layout"
                    className="scrollbar-none -mx-1 mt-3 flex snap-x gap-2 overflow-x-auto px-1 pb-1"
                  >
                    {LAYOUTS.map((item) => {
                      const active = item.id === config.layoutId
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={active}
                          disabled={layoutLocked}
                          title={item.description}
                          onClick={() => {
                            if (layoutLocked) return
                            setConfig((prev) => ({ ...prev, layoutId: item.id }))
                            shotsRef.current = []
                            setShots([])
                            setNotice(null)
                          }}
                          className={cn(
                            'flex w-[124px] shrink-0 snap-start flex-col gap-2 rounded-2xl border-2 p-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-55',
                            active
                              ? 'border-coral bg-coral-soft'
                              : 'border-line bg-paper/50 hover:border-ink/40 hover:bg-paper',
                          )}
                        >
                          <span className="flex items-center justify-between gap-1">
                            <LayoutGlyph layoutId={item.id} />
                            {active ? (
                              <Check
                                size={16}
                                strokeWidth={2}
                                aria-hidden="true"
                                className="shrink-0 text-coral-deep"
                              />
                            ) : null}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-[13px] font-bold leading-tight text-ink">
                              {item.name}
                            </span>
                            <span className="mt-0.5 block text-[11px] text-ink-soft">
                              {item.cells} foto · {item.aspectRatio}
                            </span>
                          </span>
                        </button>
                      )
                    })}
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-ink-soft">
                    {layout.description}
                    {shots.some(Boolean) && !isCapturing
                      ? ' Layout dikunci selama masih ada foto di sesi ini.'
                      : ''}
                  </p>
                </section>

                <section className="rounded-[24px] border border-white/10 bg-surface p-4 sm:p-5">
                  <h2 className="font-sans text-lg font-extrabold uppercase tracking-[-0.01em] text-ink">
                    Pengaturan jepret
                  </h2>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <SelectField
                      label="Hitung mundur"
                      value={String(config.countdownSeconds)}
                      disabled={isCapturing}
                      onChange={(value) =>
                        setConfig((prev) => ({ ...prev, countdownSeconds: Number(value) }))
                      }
                      options={Array.from({ length: LIMITS.COUNTDOWN_MAX }, (_, index) => ({
                        value: String(index + 1),
                        label: `${index + 1} detik`,
                      }))}
                    />
                    <SelectField
                      label="Jeda antar"
                      value={String(config.intervalSeconds)}
                      disabled={isCapturing}
                      onChange={(value) =>
                        setConfig((prev) => ({ ...prev, intervalSeconds: Number(value) }))
                      }
                      options={Array.from({ length: LIMITS.INTERVAL_MAX }, (_, index) => ({
                        value: String(index + 1),
                        label: `${index + 1} detik`,
                      }))}
                    />
                    <div className="col-span-2">
                      <SelectField
                        label="Filter awal"
                        value={config.filterId}
                        disabled={isCapturing}
                        onChange={(value) =>
                          setConfig((prev) => ({
                            ...prev,
                            filterId: value as SoloConfig['filterId'],
                          }))
                        }
                        options={FILTER_LIST.map((preset) => ({
                          value: preset.id,
                          label: preset.label,
                        }))}
                        hint="Filter bisa diganti kapan saja di editor."
                      />
                    </div>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <label className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-paper/50 px-3 py-2.5 text-[13px] font-semibold text-ink">
                      <input
                        type="checkbox"
                        checked={config.mirror}
                        disabled={isCapturing}
                        onChange={(event) =>
                          setConfig((prev) => ({ ...prev, mirror: event.target.checked }))
                        }
                        className="mt-0.5 h-5 w-5 rounded-[4px] accent-[var(--bb-coral)]"
                      />
                      <span>
                        Efek cermin
                        <span className="block text-[11px] font-normal leading-snug text-ink-soft">
                          Balik gambar seperti kaca.
                        </span>
                      </span>
                    </label>
                    <label className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-paper/50 px-3 py-2.5 text-[13px] font-semibold text-ink">
                      <input
                        type="checkbox"
                        checked={config.sound}
                        disabled={isCapturing}
                        onChange={(event) =>
                          setConfig((prev) => ({ ...prev, sound: event.target.checked }))
                        }
                        className="mt-0.5 h-5 w-5 rounded-[4px] accent-[var(--bb-coral)]"
                      />
                      <span>
                        Suara hitung mundur
                        <span className="block text-[11px] font-normal leading-snug text-ink-soft">
                          Bunyi tik dan rana.
                        </span>
                      </span>
                    </label>
                  </div>
                </section>

                <div className="grid gap-4 sm:grid-cols-2">
                  <section className="rounded-[24px] border border-white/10 bg-surface p-4 sm:p-5">
                    <h2 className="flex items-center gap-2 text-[14px] font-bold text-ink">
                      <ShieldCheck
                        size={18}
                        strokeWidth={1.75}
                        aria-hidden="true"
                        className="text-mint-deep"
                      />
                      Privasi singkat
                    </h2>
                    <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-4 text-[12px] leading-relaxed text-ink-soft">
                      <li>Frame kamera hanya hidup di memori tab ini.</li>
                      <li>Foto dan hiasan disimpan sementara di IndexedDB browser ini.</li>
                      <li>Unduhan langsung ke perangkatmu tanpa watermark.</li>
                    </ul>
                  </section>

                  <section className="rounded-[24px] border border-dashed border-line bg-surface/60 p-4 sm:p-5">
                    <h2 className="flex items-center gap-2 text-[14px] font-bold text-ink">
                      <Users
                        size={18}
                        strokeWidth={1.75}
                        aria-hidden="true"
                        className="text-coral-deep"
                      />
                      Mau foto berdua?
                    </h2>
                    <p className="mt-2 text-[12px] leading-relaxed text-ink-soft">
                      Buat room, kirim kode 6 huruf, lalu jepret serentak dari dua perangkat.
                    </p>
                    <Link
                      to="/ruang/baru"
                      className="mt-2 inline-flex min-h-11 items-center text-[13px] font-bold text-coral-deep underline-offset-4 hover:underline"
                    >
                      Buat room berdua
                    </Link>
                  </section>
                </div>
              </aside>
            ) : null}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmNew}
        title="Mulai sesi baru?"
        description={
          stage === 'review'
            ? 'Semua jepretan dan hiasan di sesi ini akan dihapus dari perangkat ini.'
            : 'Sesi dan hiasan yang tersimpan di perangkat ini akan dihapus.'
        }
        confirmLabel="Ya, mulai baru"
        onCancel={() => setConfirmNew(false)}
        onConfirm={performStartNew}
      />
    </div>
  )
}
