import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { Camera, Check, Smartphone, TriangleAlert } from 'lucide-react'
import { LIMITS, getLayoutById, type Participant } from '@barengbooth/shared'
import { Button } from '@/components/Button'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { QrCode } from '@/components/QrCode'
import { Card, Eyebrow } from '@/components/Section'
import { CameraStage, type StagePeer } from '@/components/room/CameraStage'
import { uploadShot, ApiClientError } from '@/lib/api'
import { playShutter, playTick, speakCountdownNumber, speakSenyum, stopSpeech } from '@/lib/audio'
import { cn } from '@/lib/cn'
import { filterCss } from '@/lib/editor/catalog'
import { eventKindLabel } from '@/lib/event'
import { captureVideoFrame } from '@/lib/image'
import { poseForShot } from '@/lib/pose'
import { COMPOSITION_META } from '@/lib/room/composition'
import { remoteShutterUrl } from '@/lib/roomCode'
import type { PeerVideoStatus } from '@/lib/useRoomPeerVideo'
import type { ScheduledSessionState, ShotStatusState } from '@/lib/useRoomSocket'
import type { CameraController } from '@/lib/useCamera'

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

function participantUploadedAll(
  participant: Participant,
  shots: ScheduledSessionState['shots'],
  shotStatuses: Record<number, ShotStatusState>,
): boolean {
  return shots.every((shot) => shotStatuses[shot.index]?.uploaded.includes(participant.key) ?? false)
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
  localVideoRef: RefObject<HTMLVideoElement | null>
  camera: CameraController
  remoteStreams: Map<string, MediaStream>
  peerStatuses: Map<string, PeerVideoStatus>
  subscribeShutter: (listener: () => void) => () => void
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
  localVideoRef: videoRef,
  camera,
  remoteStreams,
  peerStatuses,
  subscribeShutter,
  onCancelSession,
}: RoomBoothProps) {
  const layout = getLayoutById(session.config.layoutId)
  const shots = session.shots
  const brightness = session.config.brightness ?? 100
  const flashEnabled = session.config.flash !== false

  const [now, setNow] = useState(() => getServerNow())
  const [flash, setFlash] = useState(false)
  const [uploadStates, setUploadStates] = useState<Record<number, UploadState>>({})
  const [uploadErrors, setUploadErrors] = useState<Record<number, string>>({})
  const [previews, setPreviews] = useState<Record<number, string>>({})
  const [tabHidden, setTabHidden] = useState(
    () => typeof document !== 'undefined' && document.hidden,
  )
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [remoteTrigger, setRemoteTrigger] = useState(0)
  const [remoteNotice, setRemoteNotice] = useState<string | null>(null)

  const aliveRef = useRef(true)
  const capturedRef = useRef<Set<number>>(new Set())
  const dataUrlsRef = useRef<Map<number, string>>(new Map())
  const lastTickRef = useRef<string>('')
  const flashTimerRef = useRef<number | undefined>(undefined)
  const shotsRef = useRef(shots)
  shotsRef.current = shots

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
      window.clearTimeout(flashTimerRef.current)
      stopSpeech()
    }
  }, [])

  const startCamera = camera.start

  useEffect(() => {
    if (camera.status === 'idle') void startCamera()
  }, [camera.status, startCamera])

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

  const filterValue =
    session.config.filterId !== 'original' ? filterCss(session.config.filterId) : undefined

  const captureNow = useCallback(
    async (index: number): Promise<void> => {
      if (flashEnabled) {
        setFlash(true)
        window.clearTimeout(flashTimerRef.current)
        flashTimerRef.current = window.setTimeout(() => {
          if (aliveRef.current) setFlash(false)
        }, 140)
      }
      playShutter(true)
      speakSenyum(true)
      const video = videoRef.current
      const frame =
        video && video.videoWidth > 0
          ? captureVideoFrame(video, {
              maxEdge: LIMITS.CAPTURE_MAX_EDGE,
              mirror: session.config.mirror,
              quality: LIMITS.SHOT_JPEG_QUALITY,
              brightness,
              filter: filterValue,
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
    [brightness, filterValue, flashEnabled, session.config.mirror, upload, videoRef],
  )

  const captureRef = useRef(captureNow)
  captureRef.current = captureNow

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

  useEffect(() => {
    return subscribeShutter(() => setRemoteTrigger((value) => value + 1))
  }, [subscribeShutter])

  useEffect(() => {
    if (remoteTrigger === 0) return
    const pending = shotsRef.current.find((shot) => !capturedRef.current.has(shot.index))
    if (!pending) {
      setRemoteNotice('Semua jepretan sudah diambil.')
      return
    }
    capturedRef.current.add(pending.index)
    setRemoteNotice(`Jepretan ${pending.index + 1} dipicu dari remote shutter.`)
    void captureRef.current(pending.index)
  }, [remoteTrigger])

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
        speakCountdownNumber(true, displaySeconds)
      }
    }
  }, [upcoming, displaySeconds])

  const myDone = shots.filter((shot) => uploadStates[shot.index] === 'done').length
  const myFinished = shots.every((shot) => {
    const state = uploadStates[shot.index]
    return state === 'done' || state === 'error' || state === 'missed'
  })
  const selfParticipant = participants.find((participant) => participant.key === selfKey) ?? null
  const otherParticipants = participants
    .filter((participant) => participant.key !== selfKey)
    .slice()
    .sort((a, b) => Number(b.online) - Number(a.online))
  const stagePeers: StagePeer[] = otherParticipants.map((participant) => ({
    key: participant.key,
    name: participant.displayName,
    online: participant.online,
    stream: remoteStreams.get(participant.key) ?? null,
    status: peerStatuses.get(participant.key) ?? 'idle',
  }))
  const waitingNames = otherParticipants
    .filter((participant) => !participantUploadedAll(participant, shots, shotStatuses))
    .map((participant) => participant.displayName)
  const allOthersUploaded = waitingNames.length === 0

  const isLive = camera.status === 'live'
  const pose = poseForShot(
    session.sessionId,
    upcoming?.index ?? Math.max(0, shots.length - 1),
  )
  const eventLabel =
    session.config.eventKind && session.config.eventKind !== 'none'
      ? session.config.eventTitle?.trim() || eventKindLabel(session.config.eventKind)
      : null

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

      {remoteNotice ? (
        <p
          role="status"
          className="mt-4 flex items-center gap-2 rounded-sm border border-mint/50 bg-mint-soft/60 px-3.5 py-2.5 text-[13px] font-medium text-mint-deep"
        >
          <Smartphone size={15} strokeWidth={1.5} aria-hidden="true" />
          {remoteNotice}
        </p>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_0.65fr] lg:items-start">
        <div className="flex min-w-0 flex-col gap-5">
          <CameraStage
            localVideoRef={videoRef}
            localStream={camera.stream}
            cameraStatus={camera.status}
            cameraMessage={camera.message}
            onStartCamera={() => void camera.start()}
            mirror={session.config.mirror}
            filterCssValue={filterValue}
            brightness={brightness}
            selfLabel={selfParticipant?.displayName ?? 'Kamu'}
            peers={stagePeers}
            flash={flash}
            headerTitle={
              eventLabel
                ? `Event ${eventLabel} · ${shots.length} jepretan`
                : 'Photobooth bareng, dari mana saja'
            }
            overlay={
              <div
                role="status"
                aria-live="polite"
                className="pointer-events-none absolute inset-x-0 top-0 flex justify-center p-2.5 sm:p-4"
              >
                {upcoming ? (
                  <div className="flex max-w-[92%] flex-col items-center gap-2">
                    <span className="flex items-center gap-2 rounded-full bg-[#1f1b2d]/80 px-3.5 py-1.5 text-center text-[12px] font-semibold text-[#fff8f0] backdrop-blur-[2px]">
                      <span aria-hidden="true" className="text-base leading-none">
                        {pose.emoji}
                      </span>
                      <span>
                        Pose {upcoming.index + 1}: {pose.title}
                      </span>
                    </span>
                    {showNumber && displaySeconds !== null ? (
                      <span className="flex flex-col items-center rounded-lg bg-[#1f1b2d]/75 px-5 py-2.5 text-center text-[#fff8f0] backdrop-blur-[2px]">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#fff8f0]/85">
                          Jepretan {upcoming.index + 1} dari {shots.length}
                        </span>
                        <span className="font-display text-5xl font-semibold leading-none sm:text-6xl">
                          {displaySeconds}
                        </span>
                      </span>
                    ) : (
                      <span className="rounded-full bg-[#1f1b2d]/75 px-4 py-2 text-[13px] font-semibold text-[#fff8f0]">
                        {remainingMs > capSeconds * 1000
                          ? `Bersiap, jepretan ${upcoming.index + 1} dalam ${Math.ceil(
                              remainingMs / 1000,
                            )} detik`
                          : `Jepretan ${upcoming.index + 1}: ${pose.hint}`}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="rounded-full bg-[#1f1b2d]/75 px-4 py-2 text-[13px] font-semibold text-[#fff8f0]">
                    {myFinished ? 'Semua jepretanmu selesai' : 'Menyelesaikan jepretan terakhir'}
                  </span>
                )}
              </div>
            }
          />

          <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-sticker">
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
                  const shotPose = poseForShot(session.sessionId, shot.index)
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
                          <span className="ml-1.5 text-[11px] font-medium text-ink-soft">
                            {shotPose.emoji} {shotPose.title}
                          </span>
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
                    {otherParticipants.length === 0
                      ? 'Jepretanmu sudah selesai'
                      : allOthersUploaded
                        ? 'Semua foto sudah terkumpul'
                        : 'Jepretanmu sudah selesai'}
                  </p>
                  <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                    {otherParticipants.length === 0
                      ? 'Belum ada peserta lain yang terdaftar, jadi sesi menunggu sampai batas waktu unggah.'
                      : allOthersUploaded
                        ? 'Hasil akan segera tampil otomatis di layar ini.'
                        : `Menunggu ${waitingNames.join(', ')} menyelesaikan unggahan. Halaman hasil terbuka otomatis begitu semua foto masuk.`}
                  </p>
                </div>
              </div>
            </Card>
          ) : null}
        </div>

        <aside className="flex min-w-0 flex-col gap-5">
          <Card>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold tracking-tight text-ink">Peserta lain</h2>
              <span className="text-[12px] text-ink-soft">
                {otherParticipants.filter((participant) => participant.online).length} online
              </span>
            </div>
            {otherParticipants.length > 0 ? (
              <ul className="mt-3 flex flex-col gap-4">
                {otherParticipants.map((participant) => {
                  const uploadedCount = shots.filter(
                    (shot) => shotStatuses[shot.index]?.uploaded.includes(participant.key) ?? false,
                  ).length
                  return (
                    <li key={participant.key}>
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-coral-soft font-display text-base text-coral-deep">
                          {participant.displayName.charAt(0).toUpperCase() || '?'}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-ink">
                            {participant.displayName}
                          </p>
                          <p className="flex items-center gap-1.5 text-[12px] text-ink-soft">
                            <span
                              className={cn(
                                'h-1.5 w-1.5 rounded-full',
                                participant.online ? 'bg-mint' : 'bg-ink/25',
                              )}
                            />
                            {participant.online ? 'online' : 'offline'}
                            <span aria-hidden="true">·</span>
                            {uploadedCount} dari {shots.length} foto
                          </p>
                        </div>
                      </div>
                      <ul
                        className="mt-2 flex flex-wrap gap-1.5"
                        aria-label={`Status unggahan ${participant.displayName}`}
                      >
                        {shots.map((shot) => {
                          const uploaded =
                            shotStatuses[shot.index]?.uploaded.includes(participant.key) ?? false
                          return (
                            <li
                              key={shot.index}
                              className={cn(
                                'flex h-8 min-w-8 items-center justify-center gap-1 rounded-md border-2 px-1.5 text-[11px] font-semibold',
                                uploaded
                                  ? 'border-mint bg-mint-soft text-mint-deep'
                                  : 'border-dashed border-line text-ink-soft',
                              )}
                            >
                              {uploaded ? (
                                <Check size={12} strokeWidth={1.5} aria-hidden="true" />
                              ) : null}
                              <span>{shot.index + 1}</span>
                            </li>
                          )
                        })}
                      </ul>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
                Belum ada peserta lain di room ini. Kamu tetap bisa menjepret; hasil menunggu sampai
                batas waktu unggah.
              </p>
            )}
          </Card>

          {isHost ? (
            <Card>
              <div className="flex items-center gap-2">
                <Smartphone size={17} strokeWidth={1.5} aria-hidden="true" className="text-coral-deep" />
                <h2 className="text-[15px] font-semibold text-ink">Remote shutter</h2>
              </div>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                Scan QR ini dari HP untuk memicu rana kapan saja selama sesi berjalan.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <QrCode
                  value={remoteShutterUrl(code, token)}
                  size={112}
                  label="QR remote shutter"
                  caption="Scan untuk remote"
                />
                <p className="min-w-[10rem] flex-1 text-[12px] leading-relaxed text-ink-soft">
                  Biarkan halaman remote terbuka di HP. Tekan tombol besar untuk mengambil jepretan
                  berikutnya di semua kamera.
                </p>
              </div>
            </Card>
          ) : null}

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
                  {COMPOSITION_META[session.config.compositionMode].label}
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
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">Kecerahan kamera</dt>
                <dd className="font-medium text-ink">{brightness}%</dd>
              </div>
              {eventLabel ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-soft">Event</dt>
                  <dd className="text-right font-medium text-ink">{eventLabel}</dd>
                </div>
              ) : null}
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
