import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, CameraOff, Check, RefreshCw, TriangleAlert } from 'lucide-react'
import { LIMITS, getLayoutById, type Participant } from '@barengbooth/shared'
import { Button } from '@/components/Button'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Card, Eyebrow } from '@/components/Section'
import { uploadShot, ApiClientError } from '@/lib/api'
import { playShutter, playTick } from '@/lib/audio'
import { cn } from '@/lib/cn'
import { captureVideoFrame } from '@/lib/image'
import type { ScheduledSessionState, ShotStatusState } from '@/lib/useRoomSocket'
import { useCamera } from '@/lib/useCamera'

type UploadState = 'uploading' | 'done' | 'error' | 'missed'

const UPLOAD_LABEL: Record<UploadState, string> = {
  uploading: 'Mengunggah',
  done: 'Terkirim',
  error: 'Gagal terkirim',
  missed: 'Terlewat',
}

const UPLOAD_TONE: Record<UploadState, string> = {
  uploading: 'border-sun/70 bg-sun/20 text-ink',
  done: 'border-mint bg-mint-soft text-mint-deep',
  error: 'border-coral bg-coral-soft text-coral-deep',
  missed: 'border-coral bg-coral-soft text-coral-deep',
}

function uploadErrorMessage(caught: unknown): string {
  if (caught instanceof ApiClientError) return caught.message
  return 'Foto belum terkirim. Periksa koneksi lalu coba kirim ulang.'
}

export interface RoomBoothProps {
  code: string
  token: string
  selfKey: string
  participants: Participant[]
  session: ScheduledSessionState
  shotStatuses: Record<number, ShotStatusState>
  getServerNow: () => number
  isHost: boolean
  onCancelSession: () => void
}

export function RoomBooth({
  code,
  token,
  selfKey,
  participants,
  session,
  shotStatuses,
  getServerNow,
  isHost,
  onCancelSession,
}: RoomBoothProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const camera = useCamera(videoRef)
  const layout = getLayoutById(session.config.layoutId)
  const shots = session.shots

  const [now, setNow] = useState(() => getServerNow())
  const [flash, setFlash] = useState(false)
  const [uploadStates, setUploadStates] = useState<Record<number, UploadState>>({})
  const [uploadErrors, setUploadErrors] = useState<Record<number, string>>({})
  const [previews, setPreviews] = useState<Record<number, string>>({})
  const [tabHidden, setTabHidden] = useState(
    () => typeof document !== 'undefined' && document.hidden,
  )
  const [confirmCancel, setConfirmCancel] = useState(false)

  const aliveRef = useRef(true)
  const capturedRef = useRef<Set<number>>(new Set())
  const dataUrlsRef = useRef<Map<number, string>>(new Map())
  const lastTickRef = useRef<string>('')
  const flashTimerRef = useRef<number | undefined>(undefined)

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
      window.clearTimeout(flashTimerRef.current)
    }
  }, [])

  const startCamera = camera.start

  useEffect(() => {
    void startCamera()
  }, [startCamera])

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(getServerNow()), 60)
    return () => window.clearInterval(timer)
  }, [getServerNow])

  const upload = useCallback(
    async (index: number, dataUrl: string): Promise<void> => {
      setUploadStates((current) => ({ ...current, [index]: 'uploading' }))
      setUploadErrors((current) => {
        if (!(index in current)) return current
        const next = { ...current }
        delete next[index]
        return next
      })
      for (let attempt = 0; attempt < 2; attempt += 1) {
        if (!aliveRef.current) return
        try {
          await uploadShot({
            sessionId: session.sessionId,
            shotIndex: index,
            dataUrl,
            token,
          })
          if (!aliveRef.current) return
          setUploadStates((current) => ({ ...current, [index]: 'done' }))
          return
        } catch (caught) {
          if (attempt === 0) {
            await new Promise<void>((resolve) => window.setTimeout(resolve, 700))
            continue
          }
          if (!aliveRef.current) return
          setUploadStates((current) => ({ ...current, [index]: 'error' }))
          setUploadErrors((current) => ({ ...current, [index]: uploadErrorMessage(caught) }))
        }
      }
    },
    [session.sessionId, token],
  )

  const captureNow = useCallback(
    async (index: number): Promise<void> => {
      playShutter(true)
      setFlash(true)
      window.clearTimeout(flashTimerRef.current)
      flashTimerRef.current = window.setTimeout(() => {
        if (aliveRef.current) setFlash(false)
      }, 140)
      const video = videoRef.current
      const frame =
        video && video.videoWidth > 0
          ? captureVideoFrame(video, {
              maxEdge: LIMITS.CAPTURE_MAX_EDGE,
              mirror: session.config.mirror,
              quality: LIMITS.SHOT_JPEG_QUALITY,
            })
          : null
      if (!frame) {
        setUploadStates((current) => ({ ...current, [index]: 'missed' }))
        setUploadErrors((current) => ({
          ...current,
          [index]: 'Kamera belum menampilkan gambar saat jadwal jepret.',
        }))
        return
      }
      dataUrlsRef.current.set(index, frame)
      setPreviews((current) => ({ ...current, [index]: frame }))
      await upload(index, frame)
    },
    [session.config.mirror, upload],
  )

  useEffect(() => {
    for (const shot of shots) {
      if (capturedRef.current.has(shot.index)) continue
      if (now >= shot.at) {
        capturedRef.current.add(shot.index)
        if (now - shot.at > 2000) {
          setUploadStates((current) => ({ ...current, [shot.index]: 'missed' }))
          setUploadErrors((current) => ({
            ...current,
            [shot.index]:
              'Jadwal terlewat saat halaman belum siap. Kamu bisa menjepret ulang manual.',
          }))
        } else {
          void captureNow(shot.index)
        }
      }
    }
  }, [now, shots, captureNow])

  const pendingShots = shots.filter((shot) => !capturedRef.current.has(shot.index))
  const upcoming = pendingShots[0] ?? null
  const remainingMs = upcoming ? upcoming.at - now : 0
  const capSeconds = upcoming
    ? upcoming.index === 0
      ? session.config.countdownSeconds
      : session.config.intervalSeconds
    : 0
  const showNumber = Boolean(upcoming && remainingMs > 0 && remainingMs <= capSeconds * 1000)
  const displaySeconds = showNumber ? Math.ceil(remainingMs / 1000) : null

  useEffect(() => {
    if (upcoming == null || displaySeconds == null) return
    if (displaySeconds >= 1 && displaySeconds <= 3) {
      const key = `${upcoming.index}:${displaySeconds}`
      if (lastTickRef.current !== key) {
        lastTickRef.current = key
        playTick(true)
      }
    }
  }, [upcoming, displaySeconds])

  const myDone = shots.filter((shot) => uploadStates[shot.index] === 'done').length
  const myFinished = shots.every((shot) => {
    const state = uploadStates[shot.index]
    return state === 'done' || state === 'error' || state === 'missed'
  })
  const partner =
    participants.find((participant) => participant.key !== selfKey && participant.online) ??
    participants.find((participant) => participant.key !== selfKey) ??
    null
  const partnerUploaded = (index: number): boolean => {
    if (!partner) return false
    return shotStatuses[index]?.uploaded.includes(partner.key) ?? false
  }
  const partnerDone = shots.filter((shot) => partnerUploaded(shot.index)).length

  const isLive = camera.status === 'live'

  return (
    <div className="container-page pt-5 pb-10 sm:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Eyebrow>Room {code} · Sesi berlangsung</Eyebrow>
          <h1 className="mt-2 max-w-[24ch] text-balance text-2xl leading-tight tracking-tight sm:text-4xl">
            Jepretan berjalan serempak
          </h1>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-paper-deep px-3 py-1.5 text-[12px] font-semibold text-ink">
          <Camera size={14} strokeWidth={1.5} aria-hidden="true" />
          {myDone} dari {shots.length} foto terkirim
        </span>
      </div>

      {tabHidden ? (
        <p
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-sm border border-sun/60 bg-sun/25 px-3.5 py-2.5 text-[13px] text-ink"
        >
          <TriangleAlert
            size={16}
            strokeWidth={1.5}
            aria-hidden="true"
            className="mt-0.5 shrink-0"
          />
          Tab ini sedang tidak aktif. Kembali ke tab ini supaya jepretan tidak terlewat.
        </p>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_0.65fr] lg:items-start">
        <div className="flex min-w-0 flex-col gap-5">
          <div className="overflow-hidden rounded-lg border-2 border-[#1f1b2d] bg-[#1f1b2d] shadow-sticker">
            <div className={cn('relative aspect-video w-full min-h-[240px] sm:min-h-0', !isLive && 'sm:min-h-[340px]')}>
              <video
                ref={videoRef}
                playsInline
                muted
                aria-label="Pratinjau kamera kamu"
                className={cn(
                  'h-full w-full object-cover transition-opacity duration-200 motion-reduce:transition-none',
                  session.config.mirror && 'scale-x-[-1]',
                  isLive ? 'opacity-100' : 'opacity-0',
                )}
              />

              {!isLive ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center text-[#fff8f0]">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#fff8f0]/25">
                    {camera.status === 'starting' ? (
                      <Camera size={22} strokeWidth={1.5} aria-hidden="true" />
                    ) : (
                      <CameraOff size={22} strokeWidth={1.5} aria-hidden="true" />
                    )}
                  </span>
                  <div>
                    <p className="font-display text-xl">
                      {camera.status === 'starting' ? 'Menyalakan kamera...' : 'Kamera belum aktif'}
                    </p>
                    <p className="mx-auto mt-1 max-w-[40ch] text-[13px] leading-relaxed text-[#fff8f0]/75">
                      {camera.message ??
                        'Izinkan kamera agar jepretan bisa diambil otomatis sesuai jadwal.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void camera.start()}
                    disabled={camera.status === 'starting'}
                    className="inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-md border-2 border-[#fff8f0]/45 bg-transparent px-4 text-[13px] font-semibold text-[#fff8f0] transition-colors hover:border-[#fff8f0]/75 hover:bg-[#fff8f0]/10 disabled:cursor-not-allowed disabled:opacity-55"
                  >
                    <RefreshCw size={15} strokeWidth={1.5} aria-hidden="true" />
                    {camera.status === 'starting' ? 'Menyiapkan...' : 'Coba nyalakan lagi'}
                  </button>
                </div>
              ) : null}

              <div
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute inset-0 bg-paper transition-opacity duration-150 motion-reduce:transition-none',
                  flash ? 'opacity-95' : 'opacity-0',
                )}
              />

              <div
                role="status"
                aria-live="polite"
                className="pointer-events-none absolute inset-x-0 top-0 flex justify-center p-3 sm:p-4"
              >
                {upcoming ? (
                  showNumber && displaySeconds !== null ? (
                    <span className="flex flex-col items-center rounded-lg bg-[#1f1b2d]/70 px-5 py-3 text-center text-[#fff8f0] backdrop-blur-[2px]">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#fff8f0]/85">
                        Jepretan {upcoming.index + 1} dari {shots.length}
                      </span>
                      <span className="font-display text-5xl font-semibold leading-none sm:text-6xl">
                        {displaySeconds}
                      </span>
                    </span>
                  ) : (
                    <span className="rounded-full bg-[#1f1b2d]/70 px-4 py-2 text-[13px] font-semibold text-[#fff8f0]">
                      {remainingMs > capSeconds * 1000
                        ? `Bersiap, jepretan ${upcoming.index + 1} dalam ${Math.ceil(
                            remainingMs / 1000,
                          )} detik`
                        : `Jepretan ${upcoming.index + 1}`}
                    </span>
                  )
                ) : (
                  <span className="rounded-full bg-[#1f1b2d]/70 px-4 py-2 text-[13px] font-semibold text-[#fff8f0]">
                    {myFinished ? 'Semua jepretanmu selesai' : 'Menyelesaikan jepretan terakhir'}
                  </span>
                )}
              </div>
            </div>

            <div className="bg-surface p-3 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[13px] text-ink-soft" role="status" aria-live="polite">
                  {upcoming
                    ? `Jadwal jepretan ${upcoming.index + 1} dari ${shots.length}, hitung mundur mengikuti jam room yang sama.`
                    : myFinished
                      ? 'Semua jadwal selesai. Menunggu semua peserta selesai mengunggah.'
                      : 'Menyiapkan jepretan berikutnya.'}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {camera.status === 'live' && camera.devices.length > 1 ? (
                    <label className="flex items-center gap-2 text-[13px] text-ink-soft">
                      <span className="font-medium">Kamera</span>
                      <select
                        value={camera.deviceId ?? ''}
                        onChange={(event) => {
                          if (event.target.value) void camera.selectDevice(event.target.value)
                        }}
                        className="h-11 max-w-[190px] rounded-sm border border-field bg-surface px-2 text-sm text-ink focus:border-ink/50 focus:outline-none"
                      >
                        {camera.devices.map((device, index) => (
                          <option key={device.deviceId} value={device.deviceId}>
                            {device.label || `Kamera ${index + 1}`}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                  {isHost ? (
                    <Button variant="secondary" size="sm" onClick={() => setConfirmCancel(true)}>
                      Batalkan sesi
                    </Button>
                  ) : null}
                </div>
              </div>

              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {shots.map((shot) => {
                  const state = uploadStates[shot.index]
                  const preview = previews[shot.index]
                  return (
                    <li
                      key={shot.index}
                      className="flex items-center gap-3 rounded-md border border-line bg-paper/60 p-2.5"
                    >
                      <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-sm border border-line bg-paper-deep">
                        {preview ? (
                          <img
                            src={preview}
                            alt={`Pratinjau jepretan ${shot.index + 1}`}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center font-display text-xl text-ink-soft">
                            {shot.index + 1}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-ink">
                          Jepretan {shot.index + 1}
                        </p>
                        {state ? (
                          <span
                            className={cn(
                              'mt-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                              UPLOAD_TONE[state],
                            )}
                          >
                            {state === 'done' ? (
                              <Check size={12} strokeWidth={1.5} aria-hidden="true" />
                            ) : null}
                            {UPLOAD_LABEL[state]}
                          </span>
                        ) : (
                          <p className="mt-1 text-[12px] text-ink-soft">Menunggu jadwal</p>
                        )}
                        {uploadErrors[shot.index] ? (
                          <p className="mt-1 text-[12px] leading-snug text-coral-deep">
                            {uploadErrors[shot.index]}
                          </p>
                        ) : null}
                        {state === 'error' || state === 'missed' ? (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {state === 'error' && dataUrlsRef.current.get(shot.index) ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => {
                                  const dataUrl = dataUrlsRef.current.get(shot.index)
                                  if (dataUrl) void upload(shot.index, dataUrl)
                                }}
                              >
                                Kirim ulang
                              </Button>
                            ) : null}
                            {state === 'missed' ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={!isLive}
                                onClick={() => void captureNow(shot.index)}
                              >
                                Jepret sekarang
                              </Button>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>

          {myFinished ? (
            <Card>
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-mint-soft text-mint-deep">
                  <Check size={18} strokeWidth={1.5} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">
                    {partner
                      ? partnerUploadedAll(partner, shots, shotStatuses)
                        ? 'Semua foto sudah terkumpul'
                        : 'Jepretanmu sudah selesai'
                      : 'Jepretanmu sudah selesai'}
                  </p>
                  <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                    {partner
                      ? partnerUploadedAll(partner, shots, shotStatuses)
                        ? 'Hasil akan segera tampil otomatis di layar ini.'
                        : `Menunggu ${partner.displayName} menyelesaikan unggahan. Halaman hasil terbuka otomatis begitu semua foto masuk.`
                      : 'Pasangan belum bergabung, jadi sesi menunggu sampai batas waktu unggah.'}
                  </p>
                </div>
              </div>
            </Card>
          ) : null}
        </div>

        <aside className="flex min-w-0 flex-col gap-5">
          <Card>
            <h2 className="text-lg font-semibold tracking-tight text-ink">Pasanganmu</h2>
            {partner ? (
              <>
                <div className="mt-3 flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-coral-soft font-display text-lg text-coral-deep">
                    {partner.displayName.charAt(0).toUpperCase() || '?'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{partner.displayName}</p>
                    <p className="flex items-center gap-1.5 text-[12px] text-ink-soft">
                      <span
                        className={cn(
                          'h-1.5 w-1.5 rounded-full',
                          partner.online ? 'bg-mint' : 'bg-ink/25',
                        )}
                      />
                      {partner.online ? 'online' : 'offline'}
                    </p>
                  </div>
                </div>
                <p className="mt-4 text-[13px] font-medium text-ink">
                  {partnerDone} dari {shots.length} foto terkirim
                </p>
                <ul className="mt-2 flex flex-wrap gap-2" aria-label="Status unggahan pasangan">
                  {shots.map((shot) => {
                    const uploaded = partnerUploaded(shot.index)
                    return (
                      <li
                        key={shot.index}
                        className={cn(
                          'flex h-9 min-w-9 items-center justify-center gap-1 rounded-md border-2 px-2 text-[12px] font-semibold',
                          uploaded
                            ? 'border-mint bg-mint-soft text-mint-deep'
                            : 'border-dashed border-line text-ink-soft',
                        )}
                      >
                        {uploaded ? <Check size={13} strokeWidth={1.5} aria-hidden="true" /> : null}
                        <span>
                          {shot.index + 1}
                          {uploaded ? ' terkirim' : ' menunggu'}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </>
            ) : (
              <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
                Belum ada peserta lain di room ini. Kamu tetap bisa menjepret; hasil menunggu sampai
                batas waktu unggah.
              </p>
            )}
          </Card>

          <Card>
            <h2 className="text-[15px] font-semibold text-ink">Detail sesi</h2>
            <dl className="mt-3 flex flex-col gap-2 text-[13px]">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">Layout</dt>
                <dd className="font-medium text-ink">
                  {layout.name} · {shots.length} foto
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">Komposisi</dt>
                <dd className="font-medium text-ink">
                  {session.config.compositionMode === 'split'
                    ? 'Panel kiri dan kanan'
                    : 'File terpisah per orang'}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">Hitung mundur</dt>
                <dd className="font-medium text-ink">{session.config.countdownSeconds} detik</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">Jeda antar jepretan</dt>
                <dd className="font-medium text-ink">{session.config.intervalSeconds} detik</dd>
              </div>
            </dl>
            {!isHost ? (
              <p className="mt-4 text-[12px] leading-relaxed text-ink-soft">
                Sesi hanya bisa dibatalkan oleh host. Tetap di halaman ini sampai hasil muncul.
              </p>
            ) : null}
          </Card>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        title="Batalkan sesi foto?"
        description="Semua peserta akan keluar dari sesi ini dan foto yang sudah terunggah tidak ditampilkan sebagai hasil."
        confirmLabel="Ya, batalkan"
        cancelLabel="Lanjut jepret"
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => {
          setConfirmCancel(false)
          onCancelSession()
        }}
      />
    </div>
  )
}

function partnerUploadedAll(
  partner: Participant,
  shots: ScheduledSessionState['shots'],
  shotStatuses: Record<number, ShotStatusState>,
): boolean {
  return shots.every((shot) => shotStatuses[shot.index]?.uploaded.includes(partner.key) ?? false)
}
