import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Camera,
  CameraOff,
  Check,
  FlipHorizontal2,
  ImagePlus,
  LayoutGrid,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Users,
  Volume2,
} from 'lucide-react'
import { LIMITS, LAYOUTS, getLayoutById, type LayoutId } from '@barengbooth/shared'
import { Button } from '@/components/Button'
import { Card, PageHeader } from '@/components/Section'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { SelectField } from '@/components/Field'
import { Editor } from '@/components/editor/Editor'
import { cn } from '@/lib/cn'
import { playChime, playShutter, playTick, speakCountdownNumber, speakSenyum, stopSpeech } from '@/lib/audio'
import { EVENT_KIND_OPTIONS, eventKindLabel, formatEventDate, resolveEventTitle } from '@/lib/event'
import { poseForShot } from '@/lib/pose'
import { captureVideoFrame, loadImage } from '@/lib/image'
import { createInitialDoc } from '@/lib/editor/defaults'
import { clearEditorState } from '@/lib/editor/storage'
import { FILTER_LIST, filterCss, getTemplate } from '@/lib/editor/catalog'
import {
  DEFAULT_SOLO_CONFIG,
  clearSoloSession,
  loadSoloSession,
  normalizeLiveClips,
  normalizeShots,
  saveSoloSession,
  type SoloConfig,
} from '@/lib/soloSession'
import { useCamera } from '@/lib/useCamera'
import { usePageTitle } from '@/lib/usePageTitle'

type Stage = 'setup' | 'capture' | 'review' | 'editor'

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

type SoloLayoutGroup = 'all' | 'single' | 'strip' | 'row' | 'grid'

const SOLO_LAYOUT_GROUPS: Array<{ id: SoloLayoutGroup; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'single', label: 'Single' },
  { id: 'strip', label: 'Strip' },
  { id: 'row', label: 'Baris' },
  { id: 'grid', label: 'Grid' },
]

function soloLayoutGroupOf(id: LayoutId): Exclude<SoloLayoutGroup, 'all'> {
  if (id.startsWith('single-') || id === 'polaroid-4x5') return 'single'
  if (id.startsWith('strip-')) return 'strip'
  if (id.startsWith('grid-')) return 'grid'
  return 'row'
}

const SOLO_JOURNEY = [
  { id: 'setup', label: '1. Atur & Jepret' },
  { id: 'review', label: '2. Cek Foto' },
  { id: 'editor', label: '3. Hias Frame' },
  { id: 'export', label: '4. Simpan' },
] as const

function SoloJourneyBar({ stage }: { stage: Stage }) {
  const activeIndex = stage === 'review' ? 1 : stage === 'editor' ? 2 : 0
  return (
    <nav
      aria-label="Alur studio solo"
      className="border-b border-line bg-surface/85 backdrop-blur-sm"
    >
      <ol className="container-page grid grid-cols-4 gap-1.5 py-2.5 sm:flex sm:items-center sm:gap-2">
        {SOLO_JOURNEY.map((item, index) => {
          const active = index === activeIndex
          const done = index < activeIndex
          return (
            <li
              key={item.id}
              aria-current={active ? 'step' : undefined}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-full border px-2 py-1.5 text-center text-[11px] font-semibold sm:px-3.5 sm:text-xs',
                active
                  ? 'border-ink bg-ink text-paper'
                  : done
                    ? 'border-mint/40 bg-mint-soft/70 text-mint-deep'
                    : 'border-line bg-paper text-ink-soft',
              )}
            >
              <span className="truncate">{item.label}</span>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function LayoutGlyph({ layoutId }: { layoutId: LayoutId }) {
  const layout = getLayoutById(layoutId)
  return (
    <span
      aria-hidden="true"
      className="grid h-10 w-10 shrink-0 gap-[3px] rounded-[4px] border border-ink/15 bg-surface p-1"
      style={{
        gridTemplateColumns: `repeat(${layout.cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${layout.rows}, minmax(0, 1fr))`,
      }}
    >
      {Array.from({ length: layout.cells }, (_, index) => (
        <span key={index} className="rounded-[2px] bg-paper-deep" />
      ))}
    </span>
  )
}

export function SoloStudio() {
  usePageTitle('Studio solo')

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const camera = useCamera(videoRef)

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
  const [liveClips, setLiveClips] = useState<(string[] | null)[]>([])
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
  const [layoutGroup, setLayoutGroup] = useState<SoloLayoutGroup>('all')

  const uploadInputRef = useRef<HTMLInputElement | null>(null)
  const uploadTargetRef = useRef<number | null>(null)
  const cancelRef = useRef(false)
  const runIdRef = useRef(0)
  const configRef = useRef(config)
  configRef.current = config
  const shotsRef = useRef(shots)
  shotsRef.current = shots
  const liveClipsRef = useRef(liveClips)
  liveClipsRef.current = liveClips

  const layout = getLayoutById(config.layoutId)
  const cells = layout.cells
  const isCapturing = stage === 'capture'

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
        const restoredClips = normalizeLiveClips(saved.liveClips, saved.config.layoutId)
        if (restored.some(Boolean)) {
          shotsRef.current = restored
          setShots(restored)
          liveClipsRef.current = restoredClips
          setLiveClips(restoredClips)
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
      void saveSoloSession(config, shots, liveClips)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [hydrated, config, shots, liveClips, stage])

  const stopCamera = camera.stop

  // Hentikan kamera saat pindah ke review/editor; batalkan timer bila unmount.
  useEffect(() => {
    if (stage === 'review' || stage === 'editor') stopCamera()
  }, [stage, stopCamera])

  useEffect(() => {
    return () => {
      cancelRef.current = true
      runIdRef.current += 1
      stopSpeech()
    }
  }, [])

  const runCapture = useCallback(
    async (startingShots: (string | null)[], singleIndex: number | null): Promise<void> => {
      const runId = runIdRef.current + 1
      runIdRef.current = runId
      const cfg = configRef.current
      const layoutCells = getLayoutById(cfg.layoutId).cells
      const captureFilter = cfg.filterId !== 'original' ? filterCss(cfg.filterId) : undefined
      cancelRef.current = false
      setCapturing(true)
      setSoloError(null)
      setNotice(null)
      const results = Array.from(
        { length: layoutCells },
        (_, index) => startingShots[index] ?? null,
      )
      const clipResults = Array.from(
        { length: layoutCells },
        (_, index) => liveClipsRef.current[index] ?? null,
      )
      const order =
        singleIndex === null
          ? Array.from({ length: layoutCells }, (_, index) => index)
          : [singleIndex]
      try {
        for (let step = 0; step < order.length; step += 1) {
          const index = order[step] ?? 0
          setCaptureIndex(index + 1)
          const motionFrames: string[] = []
          for (let tick = cfg.countdownSeconds; tick > 0; tick -= 1) {
            if (cancelRef.current || runId !== runIdRef.current) return
            setCountdown(tick)
            playTick(cfg.sound)
            speakCountdownNumber(cfg.sound, tick)
            // Rekam diam-diam frame Live Photo di detik-detik terakhir sebelum shutter
            if (tick <= 2) {
              for (let sub = 0; sub < 4; sub += 1) {
                if (cancelRef.current || runId !== runIdRef.current) return
                const vid = videoRef.current
                if (vid) {
                  const snap = captureVideoFrame(vid, {
                    maxEdge: 480,
                    mirror: cfg.mirror,
                    quality: 0.72,
                    brightness: cfg.brightness,
                    filter: captureFilter,
                  })
                  if (snap) motionFrames.push(snap)
                }
                await delay(250)
              }
            } else {
              await delay(1000)
            }
          }
          if (cancelRef.current || runId !== runIdRef.current) return
          setCountdown(0)
          playShutter(cfg.sound)
          speakSenyum(cfg.sound)
          if (cfg.flash) {
            setFlash(true)
            window.setTimeout(() => setFlash(false), 140)
          }
          const video = videoRef.current
          const frame = video
            ? captureVideoFrame(video, {
                maxEdge: LIMITS.CAPTURE_MAX_EDGE,
                mirror: cfg.mirror,
                quality: LIMITS.SHOT_JPEG_QUALITY,
                brightness: cfg.brightness,
                filter: captureFilter,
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
          const finalSnap = captureVideoFrame(video!, {
            maxEdge: 480,
            mirror: cfg.mirror,
            quality: 0.72,
            brightness: cfg.brightness,
            filter: captureFilter,
          })
          if (finalSnap) motionFrames.push(finalSnap)
          results[index] = frame
          clipResults[index] = motionFrames.length > 1 ? motionFrames : null
          const snapshot = [...results]
          const clipSnapshot = [...clipResults]
          shotsRef.current = snapshot
          setShots(snapshot)
          liveClipsRef.current = clipSnapshot
          setLiveClips(clipSnapshot)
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
            ? 'Semua jepretan siap. Cek dulu, lalu lanjut ke editor.'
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
    liveClipsRef.current = []
    setLiveClips([])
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
        dynamic: {
          names: 'Kamu',
          title: resolveEventTitle(config.eventKind, config.eventTitle) || 'foto solo',
          date: formatEventDate(config.eventDate),
          room: '',
        },
      }),
    [
      config.layoutId,
      config.filterId,
      config.eventKind,
      config.eventTitle,
      config.eventDate,
      presetTemplateId,
    ],
  )

  if (stage === 'editor') {
    return (
      <>
        <SoloJourneyBar stage={stage} />
        <Editor
          photos={shots}
          liveClips={liveClips}
          initialDoc={editorInitialDoc}
          storageKey="solo"
          skipRestore={hasPreset}
          headerEyebrow="Studio solo"
          headerTitle="Hias hasil photobooth"
          backLabel="Kembali ke jepretan"
          onBack={() => setStage('review')}
        />
        <ConfirmDialog
          open={confirmNew}
          title="Mulai sesi baru?"
          description="Foto dan hiasan di sesi ini akan dihapus dari perangkat ini."
          confirmLabel="Ya, mulai baru"
          onCancel={() => setConfirmNew(false)}
          onConfirm={performStartNew}
        />
      </>
    )
  }

  const filledCount = shots.filter(Boolean).length
  const allFilled = filledCount === cells && cells > 0
  const missingCount = cells - filledCount
  const currentPose = poseForShot('solo', Math.max(0, captureIndex - 1))

  return (
    <>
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

      {stage === 'review' ? (
        <>
          <SoloJourneyBar stage={stage} />
          <PageHeader
            compact
            eyebrow="Studio solo"
            title="Cek jepretan dulu sebelum dihias"
            description="Ulangi satu slot kalau kurang pas, atau unggah foto dari galeri. Setelah lengkap, lanjut ke editor untuk memilih frame, latar, filter, teks, dan stiker."
          />

          <div className="container-page pt-5 pb-32 sm:pt-7 lg:pt-10 lg:pb-10">
            {notice ? (
              <p
                role="status"
                className="mt-5 rounded-sm border border-mint/40 bg-mint-soft/60 px-3.5 py-2.5 text-[13px] font-medium text-mint-deep"
              >
                {notice}
              </p>
            ) : null}
            {soloError ? (
              <p
                role="alert"
                className="mt-3 rounded-sm border border-danger/40 bg-danger/5 px-3.5 py-2.5 text-[13px] font-medium text-danger-deep"
              >
                {soloError}
              </p>
            ) : null}

            <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: cells }, (_, index) => {
                const shot = shots[index] ?? null
                return (
                  <article
                    key={index}
                    className="flex flex-col rounded-lg border border-line bg-surface p-3 shadow-sticker"
                  >
                    <div className="flex items-center justify-between gap-2 px-1 pb-2">
                      <h2 className="text-[13px] font-semibold text-ink">
                        Jepretan {index + 1}
                        <span className="ml-1.5 text-[11px] font-medium text-ink-soft">
                          {poseForShot('solo', index).emoji} {poseForShot('solo', index).title}
                        </span>
                      </h2>
                      {shot ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-mint-deep">
                          <Check size={13} strokeWidth={1.5} aria-hidden="true" />
                          Terisi
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-ink-soft">Kosong</span>
                      )}
                    </div>
                    {shot ? (
                      <img
                        src={shot}
                        alt={`Jepretan ke-${index + 1}`}
                        className="aspect-[4/3] w-full rounded-sm border border-line bg-paper-deep object-cover"
                      />
                    ) : (
                      <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1 rounded-sm border border-dashed border-line bg-paper/70 text-center">
                        <span className="font-display text-lg text-ink-soft">Slot kosong</span>
                        <span className="text-xs text-ink-soft">Ambil ulang atau unggah file</span>
                      </div>
                    )}
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <Button
                        variant={shot ? 'secondary' : 'primary'}
                        size="sm"
                        onClick={() => void retakeShot(index)}
                        disabled={capturing || uploading}
                      >
                        <Camera size={16} strokeWidth={1.5} aria-hidden="true" />
                        {shot ? 'Ulangi' : 'Ambil foto'}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openUpload(index)}
                        disabled={capturing || uploading}
                      >
                        <ImagePlus size={16} strokeWidth={1.5} aria-hidden="true" />
                        Unggah
                      </Button>
                      {shot ? (
                        <button
                          type="button"
                          aria-label={`Hapus jepretan ${index + 1}`}
                          onClick={() => deleteShot(index)}
                          disabled={capturing || uploading}
                          className="ml-auto inline-flex h-11 w-11 items-center justify-center rounded-md border-2 border-line text-ink-soft transition-colors hover:border-danger/50 hover:bg-danger/5 hover:text-danger-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Trash2 size={17} strokeWidth={1.5} aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  </article>
                )
              })}
            </div>

            <div className="mt-6 flex flex-col gap-4 rounded-lg border border-line bg-surface p-4 shadow-sticker sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div>
                <p className="text-sm font-semibold text-ink">
                  {allFilled
                    ? `${cells} dari ${cells} jepretan siap dihias`
                    : `Masih ada ${missingCount} slot kosong`}
                </p>
                <p className="mt-0.5 text-[13px] text-ink-soft">
                  {allFilled
                    ? 'Lanjut ke editor untuk memilih frame, latar, filter, teks, dan stiker.'
                    : 'Isi semua slot dengan mengambil foto atau mengunggah file supaya layout tetap rapi.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="ghost" size="md" onClick={() => setConfirmNew(true)}>
                  <RotateCcw size={17} strokeWidth={1.5} aria-hidden="true" />
                  Mulai baru
                </Button>
                <Button size="lg" onClick={advanceToEditor} disabled={!allFilled}>
                  Lanjut ke editor
                </Button>
              </div>
            </div>

            <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 pt-3 pb-[calc(0.75rem_+_env(safe-area-inset-bottom))] shadow-[0_-12px_30px_-20px_rgba(0,0,0,0.45)] backdrop-blur-md lg:hidden">
              <div className="mx-auto flex max-w-2xl flex-col gap-2">
                <p className="truncate text-[12px] text-ink-soft">
                  {allFilled
                    ? `${cells} dari ${cells} jepretan siap dihias`
                    : `Masih ada ${missingCount} slot kosong`}
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="lg"
                    className="min-w-0 shrink-0"
                    onClick={() => setConfirmNew(true)}
                  >
                    Mulai baru
                  </Button>
                  <Button
                    size="lg"
                    className="min-w-0 flex-1"
                    onClick={advanceToEditor}
                    disabled={!allFilled}
                  >
                    Lanjut ke editor
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : (
        <>
          <SoloJourneyBar stage={stage} />
          <PageHeader
            compact
            eyebrow="Studio solo"
            title="Bilik foto di browser, tanpa antre"
            description="Pilih layout, nyalakan kamera, lalu jepret. Semua diproses di perangkatmu: tanpa watermark, tanpa akun, dan fotomu tetap di perangkat ini."
          />

          <div className="container-page pt-5 pb-10 sm:pt-7">
            {notice ? (
              <p
                role="status"
                className="mt-5 rounded-sm border border-mint/40 bg-mint-soft/60 px-3.5 py-2.5 text-[13px] font-medium text-mint-deep"
              >
                {notice}
              </p>
            ) : null}
            {soloError ? (
              <p
                role="alert"
                className="mt-3 rounded-sm border border-danger/40 bg-danger/5 px-3.5 py-2.5 text-[13px] font-medium text-danger-deep"
              >
                {soloError}
              </p>
            ) : null}

            <div className="mt-7 grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-start">
              <div className="flex min-w-0 flex-col gap-4">
                <div className="overflow-hidden rounded-lg border-2 border-[#1f1b2d] bg-[#1f1b2d] shadow-sticker">
                  <div
                    className={cn(
                      'relative aspect-video w-full',
                      camera.status !== 'live' && 'min-h-[240px] sm:min-h-[360px]',
                    )}
                  >
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      aria-label="Pratinjau kamera"
                      style={{
                        filter:
                          [
                            config.filterId !== 'original' ? filterCss(config.filterId) : '',
                            config.brightness !== 100 ? `brightness(${config.brightness}%)` : '',
                          ]
                            .filter(Boolean)
                            .join(' ') || undefined,
                      }}
                      className={cn(
                        'h-full w-full object-cover transition-opacity duration-200 motion-reduce:transition-none',
                        config.mirror && 'scale-x-[-1]',
                        camera.status === 'live' ? 'opacity-100' : 'opacity-0',
                      )}
                    />

                    <div
                      aria-hidden="true"
                      className={cn(
                        'pointer-events-none absolute inset-0 bg-paper transition-opacity duration-150 motion-reduce:transition-none',
                        flash ? 'opacity-95' : 'opacity-0',
                      )}
                    />

                    {isCapturing ? (
                      <div
                        role="status"
                        aria-live="assertive"
                        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#1f1b2d]/55 px-4 text-center text-[#fff8f0]"
                      >
                        <span className="flex max-w-[92%] items-center gap-2 rounded-full bg-[#1f1b2d]/65 px-3.5 py-1.5 text-[12px] font-semibold text-[#fff8f0]">
                          <span aria-hidden="true" className="text-base leading-none">
                            {currentPose.emoji}
                          </span>
                          <span>
                            Pose {captureIndex}: {currentPose.title}
                          </span>
                        </span>
                        {countdown !== null ? (
                          <>
                            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#fff8f0]/85">
                              Jepretan {captureIndex} dari {cells}
                            </p>
                            <span className="mt-2 font-display text-[5.5rem] font-semibold leading-none drop-shadow-[0_2px_18px_rgba(0,0,0,0.4)] sm:text-[7.5rem]">
                              {countdown === 0 ? 'Jepret' : countdown}
                            </span>
                          </>
                        ) : breakCount !== null ? (
                          <>
                            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#fff8f0]/85">
                              Jeda
                            </p>
                            <p className="mt-2 font-display text-3xl sm:text-4xl">
                              Siap-siap, {breakCount} detik lagi
                            </p>
                          </>
                        ) : (
                          <p className="font-display text-3xl">Menyiapkan kamera</p>
                        )}
                      </div>
                    ) : null}

                    {!isCapturing && camera.status !== 'live' ? (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center text-[#fff8f0]">
                        <span className="flex h-14 w-14 items-center justify-center rounded-full border border-[#fff8f0]/25">
                          {camera.status === 'blocked' ||
                          camera.status === 'unsupported' ||
                          camera.status === 'error' ? (
                            <CameraOff size={24} strokeWidth={1.5} aria-hidden="true" />
                          ) : (
                            <Camera size={24} strokeWidth={1.5} aria-hidden="true" />
                          )}
                        </span>
                        <div>
                          <p className="font-display text-xl">
                            {camera.status === 'starting'
                              ? 'Menyalakan kamera...'
                              : 'Kamera belum menyala'}
                          </p>
                          <p className="mx-auto mt-1 max-w-[42ch] text-[13px] leading-relaxed text-[#fff8f0]/75">
                            {camera.message ??
                              'Kami butuh izin kamera untuk pratinjau. Tidak ada rekaman yang dikirim ke mana pun.'}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => void camera.start()}
                            disabled={camera.status === 'starting'}
                            className="inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-md border-2 border-[#fff8f0]/45 bg-transparent px-4 text-[13px] font-semibold text-[#fff8f0] transition-colors hover:border-[#fff8f0]/75 hover:bg-[#fff8f0]/10 disabled:cursor-not-allowed disabled:opacity-55"
                          >
                            {camera.status === 'starting'
                              ? 'Menyalakan...'
                              : camera.status === 'idle'
                                ? 'Nyalakan kamera'
                                : 'Coba lagi'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openUpload(null)}
                            disabled={uploading}
                            className="inline-flex h-11 items-center gap-2 rounded-md px-4 text-[13px] font-semibold text-[#fff8f0] underline-offset-4 transition-colors hover:bg-[#fff8f0]/10 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fff8f0] disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            <ImagePlus size={17} strokeWidth={1.5} aria-hidden="true" />
                            Unggah foto
                          </button>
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
                                  'relative h-14 w-20 overflow-hidden rounded-sm border-2 bg-paper-deep',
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
                                  <span className="flex h-full w-full items-center justify-center text-[11px] font-semibold text-ink-soft">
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
                              ? `Bersiap, jepretan ${captureIndex} dari ${cells} dalam ${countdown === 0 ? 'sekarang' : `${countdown} detik`} · ${currentPose.emoji} ${currentPose.title}.`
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
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="lg"
                          onClick={() => void startSession()}
                          disabled={camera.status === 'starting' || uploading}
                        >
                          <Camera size={18} strokeWidth={1.5} aria-hidden="true" />
                          {camera.status === 'starting'
                            ? 'Menyiapkan...'
                            : `Mulai jepret (${cells} foto)`}
                        </Button>
                        <Button
                          variant="secondary"
                          size="lg"
                          onClick={() => openUpload(null)}
                          disabled={uploading || camera.status === 'starting'}
                        >
                          <ImagePlus size={18} strokeWidth={1.5} aria-hidden="true" />
                          {uploading ? 'Memuat foto...' : 'Unggah foto'}
                        </Button>
                        {camera.status === 'live' && camera.devices.length > 1 ? (
                          <div className="ml-auto flex items-center gap-2">
                            <label
                              htmlFor="solo-camera-select"
                              className="text-[13px] font-medium text-ink-soft"
                            >
                              Kamera
                            </label>
                            <select
                              id="solo-camera-select"
                              value={camera.deviceId ?? ''}
                              onChange={(event) => {
                                if (event.target.value) void camera.selectDevice(event.target.value)
                              }}
                              className="h-11 max-w-[200px] rounded-sm border border-field bg-surface px-2 text-sm text-ink focus:border-ink/50 focus:outline-none"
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
                    )}
                  </div>
                </div>

                <div className="rounded-md border border-dashed border-line bg-paper/70 px-4 py-3 text-[13px] leading-relaxed text-ink-soft">
                  Belum ada kamera atau izinnya diblokir? Tombol <strong>Unggah foto</strong>{' '}
                  memakai file JPG, PNG, atau WebP dari galeri (maksimal 10 MB per file) dan tetap
                  diproses di perangkatmu.
                </div>
              </div>

              <aside className="flex min-w-0 flex-col gap-5">
                <Card>
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-ink">
                      <LayoutGrid
                        size={18}
                        strokeWidth={1.75}
                        aria-hidden="true"
                        className="text-coral-deep"
                      />
                      Layout
                    </h2>
                    <span className="text-xs font-medium text-ink-soft">{cells} foto</span>
                  </div>
                  <div
                    className="mt-3 flex flex-wrap gap-1.5"
                    role="group"
                    aria-label="Kelompok layout"
                  >
                    {SOLO_LAYOUT_GROUPS.map((group) => {
                      const active = layoutGroup === group.id
                      return (
                        <button
                          key={group.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setLayoutGroup(group.id)}
                          className={cn(
                            'inline-flex h-9 cursor-pointer items-center rounded-full border px-3 text-xs font-semibold transition-colors',
                            active
                              ? 'border-ink bg-ink text-paper'
                              : 'border-line bg-surface text-ink-soft hover:border-ink/50 hover:text-ink',
                          )}
                        >
                          {group.label}
                        </button>
                      )
                    })}
                  </div>
                  <div className="mt-3 grid max-h-[300px] grid-cols-2 gap-2 overflow-y-auto pr-0.5">
                    {LAYOUTS.filter(
                      (item) => layoutGroup === 'all' || soloLayoutGroupOf(item.id) === layoutGroup,
                    ).map((item) => {
                      const active = item.id === config.layoutId
                      const locked = isCapturing || shots.some(Boolean)
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={active}
                          disabled={locked}
                          title={item.description}
                          onClick={() => {
                            if (locked) return
                            setConfig((prev) => ({ ...prev, layoutId: item.id }))
                            shotsRef.current = []
                            setShots([])
                            setNotice(null)
                          }}
                          className={cn(
                            'relative flex flex-col gap-2 rounded-md border-2 p-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-55 sm:flex-row sm:items-center sm:gap-2.5',
                            active
                              ? 'border-ink bg-coral-soft'
                              : 'border-line bg-surface hover:border-ink/40 hover:bg-paper',
                          )}
                        >
                          <LayoutGlyph layoutId={item.id} />
                          <span className="min-w-0 sm:flex-1">
                            <span className="flex items-center justify-between gap-1 text-[13px] font-semibold leading-tight text-ink">
                              {item.name}
                              {active ? (
                                <Check
                                  size={16}
                                  strokeWidth={1.5}
                                  aria-hidden="true"
                                  className="shrink-0 text-ink"
                                />
                              ) : null}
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
                </Card>

                <Card>
                  <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-ink">
                    <SlidersHorizontal
                      size={18}
                      strokeWidth={1.75}
                      aria-hidden="true"
                      className="text-coral-deep"
                    />
                    Pengaturan jepret
                  </h2>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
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
                      label="Jeda antar jepretan"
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
                    <div className="sm:col-span-2">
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
                    <div className="sm:col-span-2">
                      <label className="flex flex-col gap-2 text-[13px] text-ink">
                        <span className="flex items-center justify-between gap-3">
                          <span className="font-medium">Kecerahan kamera</span>
                          <span className="text-[12px] font-semibold text-ink-soft">
                            {config.brightness}%
                          </span>
                        </span>
                        <input
                          type="range"
                          min={50}
                          max={150}
                          step={5}
                          value={config.brightness}
                          disabled={isCapturing}
                          onChange={(event) =>
                            setConfig((prev) => ({
                              ...prev,
                              brightness: Number(event.target.value),
                            }))
                          }
                          className="h-2 w-full cursor-pointer accent-coral disabled:cursor-not-allowed"
                          aria-label="Kecerahan kamera"
                        />
                      </label>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-col gap-2.5">
                    <label
                      className={cn(
                        'flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-line bg-paper/60 px-3 text-sm text-ink',
                        isCapturing && 'cursor-not-allowed opacity-60',
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={config.mirror}
                        disabled={isCapturing}
                        onChange={(event) =>
                          setConfig((prev) => ({ ...prev, mirror: event.target.checked }))
                        }
                        className="h-5 w-5 rounded-[4px] border-line accent-coral"
                      />
                      <FlipHorizontal2
                        size={17}
                        strokeWidth={1.75}
                        aria-hidden="true"
                        className="shrink-0 text-ink-soft"
                      />
                      <span>
                        Efek cermin
                        <span className="block text-xs text-ink-soft">
                          Membalik gambar seperti kaca saat mengambil foto.
                        </span>
                      </span>
                    </label>
                    <label
                      className={cn(
                        'flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-line bg-paper/60 px-3 text-sm text-ink',
                        isCapturing && 'cursor-not-allowed opacity-60',
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={config.sound}
                        disabled={isCapturing}
                        onChange={(event) =>
                          setConfig((prev) => ({ ...prev, sound: event.target.checked }))
                        }
                        className="h-5 w-5 rounded-[4px] border-line accent-coral"
                      />
                      <Volume2
                        size={17}
                        strokeWidth={1.75}
                        aria-hidden="true"
                        className="shrink-0 text-ink-soft"
                      />
                      <span>
                        Suara hitung mundur
                        <span className="block text-xs text-ink-soft">
                          Bunyi tik, suara angka, dan rana saat menjepret.
                        </span>
                      </span>
                    </label>
                    <label
                      className={cn(
                        'flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-line bg-paper/60 px-3 text-sm text-ink',
                        isCapturing && 'cursor-not-allowed opacity-60',
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={config.flash}
                        disabled={isCapturing}
                        onChange={(event) =>
                          setConfig((prev) => ({ ...prev, flash: event.target.checked }))
                        }
                        className="h-5 w-5 rounded-[4px] border-line accent-coral"
                      />
                      <span>
                        Efek kilat layar
                        <span className="block text-xs text-ink-soft">
                          Kilat putih singkat di layar saat rana ditekan.
                        </span>
                      </span>
                    </label>
                  </div>

                  <div className="mt-5 border-t border-dashed border-line pt-4">
                    <h3 className="text-[13px] font-semibold text-ink">Mode event</h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                      Judul dan tanggal otomatis dipakai di halaman editor dan hasil cetak.
                    </p>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <SelectField
                        label="Jenis event"
                        value={config.eventKind}
                        disabled={isCapturing}
                        options={EVENT_KIND_OPTIONS}
                        onChange={(value) =>
                          setConfig((prev) => ({
                            ...prev,
                            eventKind: value as SoloConfig['eventKind'],
                          }))
                        }
                      />
                      <label className="flex flex-col gap-1.5 text-[13px] text-ink">
                        <span className="font-medium">Tanggal event</span>
                        <input
                          type="date"
                          value={config.eventDate}
                          disabled={isCapturing}
                          onChange={(event) =>
                            setConfig((prev) => ({ ...prev, eventDate: event.target.value }))
                          }
                          className="h-11 w-full rounded-sm border border-field bg-surface px-3 text-sm text-ink focus:border-ink/50 focus:outline-none disabled:opacity-60"
                        />
                      </label>
                      <label className="flex flex-col gap-1.5 text-[13px] text-ink sm:col-span-2">
                        <span className="font-medium">Judul event</span>
                        <input
                          type="text"
                          maxLength={60}
                          value={config.eventTitle}
                          disabled={isCapturing}
                          placeholder={
                            resolveEventTitle(config.eventKind, '') ||
                            'Opsional, mis. Ulang tahun Ayu'
                          }
                          onChange={(event) =>
                            setConfig((prev) => ({ ...prev, eventTitle: event.target.value }))
                          }
                          className="h-11 w-full rounded-sm border border-field bg-surface px-3 text-sm text-ink placeholder:text-ink-soft/70 focus:border-ink/50 focus:outline-none disabled:opacity-60"
                        />
                      </label>
                    </div>
                    {config.eventKind !== 'none' ? (
                      <p className="mt-2 text-[12px] text-ink-soft">
                        Event aktif: {eventKindLabel(config.eventKind)}
                        {formatEventDate(config.eventDate)
                          ? ` · ${formatEventDate(config.eventDate)}`
                          : ''}
                      </p>
                    ) : null}
                  </div>
                </Card>

                <Card>
                  <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
                    <ShieldCheck
                      size={18}
                      strokeWidth={1.5}
                      aria-hidden="true"
                      className="text-mint-deep"
                    />
                    Privasi singkat
                  </h2>
                  <ul className="mt-2.5 flex flex-col gap-1.5 text-[13px] leading-relaxed text-ink-soft">
                    <li>Frame kamera hanya hidup di memori tab ini.</li>
                    <li>Foto dan hasil hiasan disimpan sementara di IndexedDB browser ini.</li>
                    <li>Unduhan langsung dari browser ke perangkatmu tanpa watermark.</li>
                  </ul>
                </Card>

                <div className="rounded-lg border border-dashed border-line bg-paper-deep/40 p-5">
                  <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                    <Users
                      size={17}
                      strokeWidth={1.5}
                      aria-hidden="true"
                      className="text-coral-deep"
                    />
                    Mau foto berdua?
                  </p>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
                    Buat room, kirim kode 6 huruf ke pasanganmu, lalu jepret serentak dari dua
                    perangkat. Hasilnya bisa digabung dalam satu sel atau strip terpisah.
                  </p>
                  <Link
                    to="/ruang/baru"
                    className="mt-3 inline-flex h-11 items-center text-[13px] font-semibold text-coral-deep underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                  >
                    Buat room berdua
                  </Link>
                </div>
              </aside>
            </div>
          </div>
        </>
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
    </>
  )
}
