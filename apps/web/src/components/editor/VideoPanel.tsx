import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Download, Film, RefreshCw } from 'lucide-react'
import { downloadBlob } from '@/lib/image'
import {
  canRecordVideo,
  pickVideoMime,
  recordPhotoVideo,
  type VideoMotion,
  type VideoResult,
} from '@/lib/editor/video'
import type { EditorDoc } from '@/lib/editor/types'

interface VideoPanelProps {
  doc: EditorDoc
  photos: (string | null)[]
  onPrev: () => void
  onNext: () => void
}

const DURATIONS = [0.8, 1.2, 1.6]
const SEGMENT_IDLE =
  'border-ed-line-strong bg-ed-fill text-ed-muted-2 hover:border-ed-text hover:text-ed-text'
const SEGMENT_ACTIVE = 'border-ed-accent-line bg-ed-accent text-ed-on-accent'

export function VideoPanel({ doc, photos, onPrev, onNext }: VideoPanelProps) {
  const [seconds, setSeconds] = useState(1.2)
  const [motion, setMotion] = useState<VideoMotion>('zoom')
  const [includeFrame, setIncludeFrame] = useState(true)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<VideoResult | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [supported] = useState(() => canRecordVideo())
  const urlRef = useRef<string | null>(null)

  const photoCount = photos.filter(Boolean).length
  const totalSeconds = (photoCount + (includeFrame ? 1 : 0)) * seconds

  const clearResult = (): void => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current)
      urlRef.current = null
    }
    setPreviewUrl(null)
    setResult(null)
    setError(null)
    setProgress(0)
  }

  useEffect(() => {
    return () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    }
  }, [])

  const changeSeconds = (value: number): void => {
    if (value === seconds || busy) return
    setSeconds(value)
    clearResult()
  }

  const changeMotion = (value: VideoMotion): void => {
    if (value === motion || busy) return
    setMotion(value)
    clearResult()
  }

  const toggleIncludeFrame = (): void => {
    if (busy) return
    setIncludeFrame((value) => !value)
    clearResult()
  }

  const handleGenerate = async (): Promise<void> => {
    if (busy) return
    clearResult()
    setBusy(true)
    try {
      const generated = await recordPhotoVideo(
        doc,
        photos,
        {
          secondsPerSlide: seconds,
          motion,
          includeFrame,
        },
        setProgress,
      )
      const url = URL.createObjectURL(generated.blob)
      urlRef.current = url
      setPreviewUrl(url)
      setResult(generated)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Video gagal dibuat. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  const handleDownload = (): void => {
    if (!result) return
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '')
    downloadBlob(result.blob, `barengbooth_video_${stamp}.${result.extension}`)
  }

  return (
    <div className="relative flex flex-col rounded-lg border border-ed-line bg-ed-panel shadow-[0_18px_40px_-20px_rgba(0,0,0,0.7)] lg:h-full lg:overflow-hidden">
      <div className="min-h-0 flex-1 p-4 sm:p-5 lg:overflow-y-auto">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ed-highlight">
          Langkah 4 dari 5
        </p>
        <h2 className="mt-1.5 font-display text-2xl font-semibold leading-tight text-ed-text">
          Edit video
        </h2>
        <p className="mt-1 text-[13px] leading-relaxed text-ed-muted">
          Ubah foto menjadi video loop pendek dengan gerakan halus. Semua diproses di browser ini.
        </p>

        {!supported ? (
          <div className="mt-4 rounded-md border border-ed-warn-text/40 bg-ed-warn-soft px-3.5 py-3 text-[13px] leading-relaxed text-ed-warn-text">
            Browser ini belum mendukung perekaman video di kanvas. Foto tetap bisa dihias dan
            diunduh lewat langkah Unduh.
          </div>
        ) : null}

        <div className="mt-4 space-y-4">
          <fieldset disabled={busy}>
            <legend className="text-[12px] font-medium text-ed-muted-2">Durasi per slide</legend>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {DURATIONS.map((value) => {
                const active = seconds === value
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => changeSeconds(value)}
                    className={`inline-flex h-11 items-center justify-center rounded-md border px-2 text-[13px] font-semibold tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                      active ? SEGMENT_ACTIVE : SEGMENT_IDLE
                    }`}
                  >
                    {value.toLocaleString('id-ID')} detik
                  </button>
                )
              })}
            </div>
          </fieldset>

          <fieldset disabled={busy}>
            <legend className="text-[12px] font-medium text-ed-muted-2">Gaya gerakan</legend>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {(
                [
                  ['zoom', 'Zoom halus'],
                  ['still', 'Diam'],
                ] as Array<[VideoMotion, string]>
              ).map(([value, label]) => {
                const active = motion === value
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => changeMotion(value)}
                    className={`inline-flex h-11 items-center justify-center rounded-md border px-2 text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                      active ? SEGMENT_ACTIVE : SEGMENT_IDLE
                    }`}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </fieldset>

          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-ed-line bg-ed-fill px-3 py-2 text-[13px] text-ed-text">
            <input
              type="checkbox"
              checked={includeFrame}
              disabled={busy}
              onChange={toggleIncludeFrame}
              className="h-5 w-5 accent-[var(--ed-accent)]"
            />
            <span>
              Sertakan hasil berbingkai
              <span className="block text-xs text-ed-muted">
                Slide terakhir menampilkan strip lengkap dengan frame dan stiker.
              </span>
            </span>
          </label>

          <p className="text-xs leading-relaxed text-ed-muted">
            Perkiraan durasi{' '}
            <span className="font-semibold tabular-nums text-ed-text">
              {totalSeconds.toLocaleString('id-ID')} detik
            </span>
            . Format keluaran mengikuti dukungan browser (
            {pickVideoMime()?.includes('mp4') ? 'MP4' : 'WebM'}).
          </p>

          {!result ? (
            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={busy || !supported || photoCount === 0}
              className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-ed-accent px-4 text-sm font-semibold text-ed-on-accent transition-[filter] hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Film size={18} strokeWidth={1.5} aria-hidden="true" />
              {busy ? 'Merekam video...' : 'Buat video loop'}
            </button>
          ) : null}

          {busy ? (
            <div role="status" aria-live="polite">
              <div className="flex items-center justify-between text-xs text-ed-muted">
                <span>Merekam {Math.round(progress * 100)}%</span>
                <span className="tabular-nums">{totalSeconds.toLocaleString('id-ID')} detik</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ed-hover">
                <div
                  className="h-full rounded-full bg-ed-accent transition-[width] duration-150"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>
            </div>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="rounded-md border border-ed-danger/50 bg-ed-danger/10 px-3.5 py-2.5 text-[13px] text-ed-danger-text"
            >
              {error}
            </p>
          ) : null}

          {result && previewUrl ? (
            <div className="space-y-3">
              <video
                src={previewUrl}
                controls
                loop
                muted
                playsInline
                aria-label="Pratinjau video loop hasil foto"
                className="mx-auto aspect-[3/4] max-h-[420px] w-full max-w-[300px] rounded-md border border-ed-line bg-black object-contain"
              />
              <p
                role="status"
                className="rounded-md border border-ed-mint/40 bg-ed-mint-soft px-3.5 py-2.5 text-[13px] leading-relaxed text-ed-mint-deep"
              >
                Video siap. Durasi {result.duration.toLocaleString('id-ID')} detik, ukuran{' '}
                {Math.max(1, Math.round(result.blob.size / 1024)).toLocaleString('id-ID')} KB.
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-md bg-ed-accent px-4 text-sm font-semibold text-ed-on-accent transition-[filter] hover:brightness-105"
                >
                  <Download size={18} strokeWidth={1.5} aria-hidden="true" />
                  Unduh video
                </button>
                <button
                  type="button"
                  onClick={() => void handleGenerate()}
                  className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-md border border-ed-line-strong px-4 text-sm font-semibold text-ed-text transition-colors hover:bg-ed-hover"
                >
                  <RefreshCw size={17} strokeWidth={1.5} aria-hidden="true" />
                  Rekam ulang
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div className="sticky bottom-0 z-10 flex items-center justify-between gap-2 border-t border-ed-line bg-ed-panel/95 px-4 py-3 backdrop-blur-sm sm:px-5 lg:static">
        <button
          type="button"
          onClick={onPrev}
          className="inline-flex h-12 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-ed-line-strong px-3 text-[13px] font-semibold text-ed-text transition-colors hover:bg-ed-hover sm:px-4"
        >
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
          Sebelumnya
        </button>
        <button
          type="button"
          onClick={onNext}
          className="inline-flex h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-ed-accent px-3 text-[13px] font-semibold text-ed-on-accent transition-[filter] hover:brightness-105 sm:px-4 sm:text-sm"
        >
          Lanjut ke Unduh
          <ArrowRight size={17} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
