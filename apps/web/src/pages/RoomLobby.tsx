import { useEffect, useRef, useState, type RefObject } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  Copy,
  LogOut,
  MessageCircle,
  TriangleAlert,
  Wifi,
} from 'lucide-react'
import {
  COMPOSITION_MODES,
  LIMITS,
  LAYOUTS,
  getLayoutById,
  isLayoutId,
  type CompositionMode,
  type Participant,
  type RoomConfig,
  type RoomConfigUpdate,
  type SessionPhotoDto,
} from '@barengbooth/shared'
import { ApiClientError, getSession } from '@/lib/api'
import { Button, buttonStyles } from '@/components/Button'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { QrCode } from '@/components/QrCode'
import { SelectField } from '@/components/Field'
import { Card, PageHeader } from '@/components/Section'
import { CameraStage, type StagePeer } from '@/components/room/CameraStage'
import { RoomBooth } from '@/components/room/RoomBooth'
import { RoomResults } from '@/components/room/RoomResults'
import {
  BACKGROUNDS,
  BACKGROUND_MAP,
  BORDERS,
  FILTER_LIST,
  TEMPLATES,
  filterCss,
  getTemplate,
  isTemplateCompatible,
} from '@/lib/editor/catalog'
import { cn } from '@/lib/cn'
import { COMPOSITION_META } from '@/lib/room/composition'
import { remoteShutterUrl, roomShareUrl } from '@/lib/roomCode'
import { EVENT_KIND_OPTIONS, eventKindLabel, formatEventDate, resolveEventTitle } from '@/lib/event'
import { usePageTitle } from '@/lib/usePageTitle'
import { useRoomPeerVideo } from '@/lib/useRoomPeerVideo'
import { useRoomSocket, type RoomConnectionStatus } from '@/lib/useRoomSocket'
import { useCamera, type CameraController } from '@/lib/useCamera'
import { useRoomSession, useRoomSessions } from '@/stores/roomSessions'

const STATUS_LABEL: Record<RoomConnectionStatus, string> = {
  idle: 'menunggu',
  connecting: 'menyambung',
  open: 'tersambung',
  reconnecting: 'menyambung ulang',
  closed: 'terputus',
}

const STATUS_TONE: Record<RoomConnectionStatus, string> = {
  idle: 'bg-ink/10 text-ink-soft',
  connecting: 'bg-paper-deep text-ink-soft',
  open: 'bg-mint-soft text-mint-deep',
  reconnecting: 'bg-paper-deep text-ink-soft',
  closed: 'bg-coral-soft text-coral-deep',
}

function isCompositionMode(value: string): value is CompositionMode {
  return (COMPOSITION_MODES as readonly string[]).includes(value)
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2)
  const letters = parts.map((part) => part.charAt(0)).join('')
  return (letters || '?').toUpperCase()
}

interface RestoredResult {
  sessionId: string
  config: RoomConfig
  photos: SessionPhotoDto[]
}

function LobbyCameraCheck({
  className,
  stepLabel,
  localVideoRef,
  camera,
  selfName,
  peers,
  mirror,
  filterCssValue,
  brightness,
}: {
  className?: string
  stepLabel: string
  localVideoRef: RefObject<HTMLVideoElement | null>
  camera: CameraController
  selfName: string
  peers: StagePeer[]
  mirror: boolean
  filterCssValue?: string
  brightness?: number
}) {
  const live = camera.status === 'live'

  return (
    <Card className={className}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-coral-deep">
        {stepLabel}
      </p>
      <div className="mt-1 mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-ink">Pratinjau kamera</h2>
          <p className="mt-0.5 text-[13px] text-ink-soft">
            Begitu temanmu bergabung, kalian bisa langsung saling melihat secara real-time di sini.
          </p>
        </div>
      </div>

      <CameraStage
        localVideoRef={localVideoRef}
        localStream={camera.stream}
        cameraStatus={camera.status}
        cameraMessage={camera.message}
        onStartCamera={() => void camera.start()}
        mirror={mirror}
        filterCssValue={filterCssValue}
        brightness={brightness}
        selfLabel={selfName}
        peers={peers}
      />

      {live && camera.devices.length > 1 ? (
        <div className="mt-3">
          <SelectField
            label="Pilih kamera"
            value={camera.deviceId ?? ''}
            options={camera.devices.map((device, index) => ({
              value: device.deviceId,
              label: device.label || `Kamera ${index + 1}`,
            }))}
            onChange={(value) => {
              if (value) void camera.selectDevice(value)
            }}
          />
        </div>
      ) : null}
    </Card>
  )
}

export function RoomLobby() {
  const { code = '' } = useParams<{ code: string }>()
  const navigate = useNavigate()
  const entry = useRoomSession(code)
  const removeSession = useRoomSessions((state) => state.remove)

  const {
    status,
    snapshot,
    error,
    closedReason,
    send,
    clearError,
    getServerNow,
    scheduled,
    shotStatuses,
    complete,
    sessionNotice,
    clearSessionNotice,
    subscribeRtc,
    subscribeShutter,
  } = useRoomSocket(entry ? code : null, entry?.participantToken ?? null)

  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState<string | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)
  const [confirmForce, setConfirmForce] = useState(false)
  const [restored, setRestored] = useState<RestoredResult | null>(null)
  const [recoverTick, setRecoverTick] = useState(0)
  const [starting, setStarting] = useState(false)
  const [pendingReady, setPendingReady] = useState<boolean | null>(null)

  const lastSessionStorageKey = `barengbooth.room.lastSession.${code}`
  const lastSessionIdRef = useRef<string | null>(null)
  const recoveringRef = useRef<string | null>(null)
  const recoverTimerRef = useRef<number | undefined>(undefined)
  const initializedRef = useRef(false)

  usePageTitle(snapshot ? `Room ${snapshot.room.code}` : `Room ${code}`)

  const viewKey = scheduled
    ? `booth:${scheduled.sessionId}`
    : complete
      ? `results:${complete.sessionId}`
      : restored
        ? `results:${restored.sessionId}`
        : closedReason
          ? `closed:${closedReason}`
          : 'lobby'

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [viewKey])

  useEffect(() => {
    if (initializedRef.current) return
    initializedRef.current = true
    try {
      lastSessionIdRef.current = window.sessionStorage.getItem(lastSessionStorageKey)
    } catch {
      lastSessionIdRef.current = null
    }
  }, [lastSessionStorageKey])

  useEffect(() => {
    return () => window.clearTimeout(recoverTimerRef.current)
  }, [])

  useEffect(() => {
    if (!starting) return
    const timer = window.setTimeout(() => setStarting(false), 2500)
    return () => window.clearTimeout(timer)
  }, [starting, error, sessionNotice])

  // Tandai siap langsung di UI agar klik "Mulai sesi" sesudahnya tidak memicu dialog konfirmasi palsu.
  useEffect(() => {
    if (pendingReady === null) return
    if ((snapshot?.self?.ready ?? false) === pendingReady) {
      setPendingReady(null)
      return
    }
    const timer = window.setTimeout(() => setPendingReady(null), 3000)
    return () => window.clearTimeout(timer)
  }, [pendingReady, snapshot?.self?.ready])

  // Ingat sesi terakhir agar hasil tetap bisa dipulihkan setelah muat ulang.
  useEffect(() => {
    if (scheduled) {
      lastSessionIdRef.current = scheduled.sessionId
      window.sessionStorage.setItem(lastSessionStorageKey, scheduled.sessionId)
      setRestored(null)
      return
    }
    if (complete) {
      lastSessionIdRef.current = complete.sessionId
      window.sessionStorage.setItem(lastSessionStorageKey, complete.sessionId)
      setRestored(null)
    }
  }, [scheduled, complete, lastSessionStorageKey])

  // Pulihkan hasil sesi yang selesai saat halaman dimuat ulang atau koneksi putus.
  useEffect(() => {
    if (!entry) return
    if (status !== 'open' || !snapshot) return
    if (scheduled || complete) return
    const lastId = lastSessionIdRef.current
    if (!lastId || recoveringRef.current === lastId) return
    recoveringRef.current = lastId
    let cancelled = false
    void (async () => {
      try {
        const detail = await getSession(lastId, entry.participantToken)
        if (cancelled) return
        if (detail.status === 'completed' && detail.photos.length > 0) {
          setRestored({
            sessionId: detail.sessionId,
            config: detail.config,
            photos: detail.photos,
          })
          return
        }
        if (detail.status === 'capturing') {
          recoveringRef.current = null
          recoverTimerRef.current = window.setTimeout(() => setRecoverTick((v) => v + 1), 1800)
          return
        }
        lastSessionIdRef.current = null
        window.sessionStorage.removeItem(lastSessionStorageKey)
      } catch (caught) {
        if (cancelled) return
        recoveringRef.current = null
        if (
          caught instanceof ApiClientError &&
          (caught.code === 'SESSION_NOT_FOUND' ||
            caught.code === 'FORBIDDEN' ||
            caught.code === 'INVALID_TOKEN')
        ) {
          lastSessionIdRef.current = null
          window.sessionStorage.removeItem(lastSessionStorageKey)
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [entry, status, snapshot, scheduled, complete, recoverTick, lastSessionStorageKey])

  const leaveRoom = () => {
    send('leave', {})
    removeSession(code)
    navigate('/')
  }

  const copyLink = async () => {
    setCopyError(null)
    const url = roomShareUrl(code, entry?.shareUrl)
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      setCopyError(`Salin manual: ${url}`)
    }
  }

  const self = snapshot?.self
  const selfReady = pendingReady ?? self?.ready ?? false
  const isHost = self?.role === 'host'
  const participants = snapshot?.participants ?? []
  const otherParticipants = participants
    .filter((participant) => participant.key !== self?.key)
    .slice()
    .sort((a, b) => Number(b.online) - Number(a.online))
  const onlinePeers = otherParticipants.filter((participant) => participant.online)
  const onlineParticipants = participants.filter((participant) => participant.online)
  const onlineCount = onlineParticipants.length
  const allReady =
    onlineCount >= 2 &&
    onlineParticipants.every((participant) =>
      participant.key === self?.key ? selfReady : participant.ready,
    )
  const config = snapshot?.config
  const completedView = complete ?? restored
  const cameraNeeded = Boolean(entry && !closedReason && !completedView)

  const localVideoRef = useRef<HTMLVideoElement | null>(null)
  const camera = useCamera(localVideoRef)
  const startCamera = camera.start
  const stopCamera = camera.stop

  useEffect(() => {
    if (cameraNeeded) {
      if (camera.status === 'idle') void startCamera()
    } else if (camera.status !== 'idle') {
      stopCamera()
    }
  }, [cameraNeeded, camera.status, startCamera, stopCamera])

  const { remoteStreams, peerStatuses } = useRoomPeerVideo({
    enabled: cameraNeeded && Boolean(self?.key),
    roomCode: code,
    selfKey: self?.key ?? null,
    peerKeys: onlinePeers.map((participant) => participant.key),
    localStream: camera.stream,
    send,
    subscribeRtc,
  })
  const stagePeers: StagePeer[] = otherParticipants.map((participant) => ({
    key: participant.key,
    name: participant.displayName,
    online: participant.online,
    stream: remoteStreams.get(participant.key) ?? null,
    status: peerStatuses.get(participant.key) ?? 'idle',
  }))
  const shareUrl = roomShareUrl(code, entry?.shareUrl)
  const waText = `Ayo foto bareng di BarengBooth. Buka ${shareUrl} atau masukkan kode room ${code}.`
  const waHref = `https://wa.me/?text=${encodeURIComponent(waText)}`

  if (!entry) {
    return (
      <>
        <PageHeader
          eyebrow={`Room ${code}`}
          title="Kamu belum punya sesi di room ini"
          description="Sesi peserta disimpan di tab browser. Kalau tab ditutup atau halaman dimuat ulang di perangkat lain, kamu perlu bergabung lagi dengan kode yang sama."
        >
          <div className="mt-2 flex flex-wrap gap-3">
            <Link to={`/ruang/gabung/${code}`} className={buttonStyles('primary', 'md')}>
              Gabung room {code}
              <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </Link>
            <Link to="/ruang/gabung" className={buttonStyles('ghost', 'md')}>
              Pakai kode lain
            </Link>
          </div>
        </PageHeader>
      </>
    )
  }

  if (closedReason) {
    return (
      <>
        <PageHeader
          eyebrow={`Room ${code}`}
          title="Room ini sudah selesai"
          description={closedReason}
        >
          <div className="mt-2 flex flex-wrap gap-3">
            <Button
              onClick={() => {
                removeSession(code)
                navigate('/')
              }}
            >
              Kembali ke beranda
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                removeSession(code)
                navigate('/ruang/gabung')
              }}
            >
              Gabung room lain
            </Button>
          </div>
        </PageHeader>
      </>
    )
  }

  if (scheduled && self && snapshot) {
    return (
      <RoomBooth
        key={scheduled.sessionId}
        code={code}
        token={entry.participantToken}
        selfKey={self.key}
        participants={participants}
        session={scheduled}
        shotStatuses={shotStatuses}
        getServerNow={getServerNow}
        isHost={isHost}
        localVideoRef={localVideoRef}
        camera={camera}
        remoteStreams={remoteStreams}
        peerStatuses={peerStatuses}
        subscribeShutter={subscribeShutter}
        onCancelSession={() => {
          const sent = send('session.cancel', {})
          if (!sent) {
            setLocalError('Koneksi room terputus. Tunggu tersambung lagi untuk membatalkan sesi.')
          }
        }}
      />
    )
  }

  if (completedView && self) {
    return (
      <RoomResults
        key={completedView.sessionId}
        code={code}
        token={entry.participantToken}
        selfKey={self.key}
        participants={participants}
        sessionId={completedView.sessionId}
        config={completedView.config}
        photos={completedView.photos}
        isHost={isHost}
        onRetake={() => send('session.retake', {})}
        onEndRoom={() => send('room.end', {})}
      />
    )
  }

  const showBanner = error ?? localError
  const dimmed = !isHost
  const compatibleTemplates = config
    ? TEMPLATES.filter((template) => isTemplateCompatible(template, config.layoutId))
    : []
  const hasKnownBackground = config ? Boolean(BACKGROUND_MAP[config.backgroundId]) : true

  const updateConfig = (patch: RoomConfigUpdate) => {
    setLocalError(null)
    const sent = send('config.update', { config: patch })
    if (!sent) setLocalError('Koneksi room terputus. Perubahan belum terkirim, coba lagi.')
  }

  const notReadyNames = onlineParticipants
    .filter((participant) => !participant.ready)
    .map((participant) => participant.displayName)

  const toggleReady = () => {
    const next = !selfReady
    setPendingReady(next)
    const sent = send('ready.set', { ready: next })
    if (!sent) {
      setPendingReady(null)
      setLocalError('Koneksi room terputus. Coba lagi sebentar.')
    }
  }

  const requestStart = () => {
    setLocalError(null)
    if (!isHost) return
    if (onlineCount < 2) return
    if (allReady) {
      setStarting(true)
      const sent = send('session.start', { force: false })
      if (!sent) {
        setStarting(false)
        setLocalError('Koneksi room terputus. Tunggu tersambung lagi untuk memulai sesi.')
      }
      return
    }
    setConfirmForce(true)
  }

  return (
    <>
      <PageHeader
        compact
        eyebrow={`Room ${code}`}
        title={snapshot?.room.name ?? 'Bilik foto grup'}
        description={
          snapshot
            ? `${onlineCount} dari ${snapshot.room.maxParticipants} peserta online`
            : 'Menyiapkan room...'
        }
        aside={
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold',
              STATUS_TONE[status],
            )}
          >
            <Wifi size={14} strokeWidth={1.5} aria-hidden="true" />
            {STATUS_LABEL[status]}
          </span>
        }
      />

      <div className="container-page pt-5 pb-32 sm:pt-7 lg:pt-9 lg:pb-10">
        {sessionNotice ? (
          <div
            role="status"
            className="mt-5 flex items-start justify-between gap-4 rounded-sm border border-sun/60 bg-sun/25 px-3.5 py-3 text-[13px] text-ink"
          >
            <span className="flex items-start gap-2">
              <TriangleAlert
                size={16}
                strokeWidth={1.5}
                aria-hidden="true"
                className="mt-0.5 shrink-0"
              />
              {sessionNotice}
            </span>
            <button
              type="button"
              onClick={clearSessionNotice}
              className="shrink-0 text-[12px] font-semibold underline underline-offset-2"
            >
              Tutup
            </button>
          </div>
        ) : null}

        {showBanner ? (
          <div
            role="alert"
            className="mt-5 flex items-start justify-between gap-4 rounded-sm border border-coral/40 bg-coral-soft/50 px-3.5 py-3 text-[13px] text-coral-deep"
          >
            <span className="flex items-start gap-2">
              <TriangleAlert
                size={16}
                strokeWidth={1.5}
                aria-hidden="true"
                className="mt-0.5 shrink-0"
              />
              {showBanner}
            </span>
            <button
              type="button"
              onClick={() => {
                clearError()
                setLocalError(null)
              }}
              className="shrink-0 text-[12px] font-semibold underline underline-offset-2"
            >
              Tutup
            </button>
          </div>
        ) : null}

        <div className="mt-6 flex flex-col gap-6 lg:grid lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
          <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
            <Card className={`${isHost ? 'order-5' : 'order-3'} lg:order-3`}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-coral-deep">
                {isHost ? 'Langkah 5' : 'Langkah 3'} · Peserta
              </p>
              <div className="mt-1 flex items-center justify-between gap-4">
                <h2 className="text-lg font-semibold tracking-tight text-ink">Peserta</h2>
                <span className="text-[12px] text-ink-soft">
                  {onlineCount} dari {snapshot?.room.maxParticipants ?? LIMITS.ROOM_MAX_PARTICIPANTS} kursi terisi
                </span>
              </div>

              {participants.length === 0 ? (
                <p className="mt-3 text-[14px] text-ink-soft" role="status">
                  Menunggu data peserta dari room...
                </p>
              ) : (
                <ul className="mt-4 flex flex-col gap-2">
                  {participants.map((participant) => {
                    const isSelf = participant.key === self?.key
                    const ready = isSelf ? selfReady : participant.ready
                    return (
                      <li
                        key={participant.key}
                        className="flex items-center gap-3 rounded-md border border-line bg-paper px-3 py-3"
                      >
                        <span
                          className={cn(
                            'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold',
                            participant.role === 'host'
                              ? 'bg-ink text-paper'
                              : 'bg-coral-soft text-coral-deep',
                          )}
                        >
                          {initials(participant.displayName)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14px] font-semibold text-ink">
                            {participant.displayName}
                            {isSelf ? (
                              <span className="ml-1.5 text-[11px] font-medium text-ink-soft">
                                (kamu)
                              </span>
                            ) : null}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-ink-soft">
                            <span
                              className={cn(
                                'h-1.5 w-1.5 rounded-full',
                                participant.online ? 'bg-mint' : 'bg-ink/25',
                              )}
                            />
                            {participant.online
                              ? ready
                                ? 'online, siap'
                                : 'online, belum siap'
                              : 'offline'}
                            <span aria-hidden="true">·</span>
                            {participant.role === 'host' ? 'host' : 'tamu'}
                          </p>
                        </div>
                        {participant.online && ready ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-mint-soft px-2.5 py-1 text-[11px] font-semibold text-mint-deep">
                            <Check size={12} strokeWidth={1.5} aria-hidden="true" />
                            siap
                          </span>
                        ) : null}
                        {isHost && !isSelf ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              const sent = send('participant.kick', { key: participant.key })
                              if (!sent) {
                                setLocalError('Koneksi room terputus. Coba lagi sebentar.')
                              }
                            }}
                          >
                            Keluarkan
                          </Button>
                        ) : null}
                      </li>
                    )
                  })}
                </ul>
              )}

              {participants.length < (snapshot?.room.maxParticipants ?? LIMITS.ROOM_MAX_PARTICIPANTS) ? (
                <div className="mt-4 rounded-sm border border-dashed border-line bg-paper-deep/30 px-3.5 py-3 text-[13px] leading-relaxed text-ink-soft">
                  Masih ada kursi kosong. Bagikan kode{' '}
                  <span className="font-semibold tracking-[0.16em] text-ink">{code}</span>, lalu
                  tunggu temanmu muncul di daftar ini.
                </div>
              ) : null}
            </Card>

            <LobbyCameraCheck
              className="order-1 lg:order-1"
              stepLabel="Langkah 1 · Pratinjau kamera"
              localVideoRef={localVideoRef}
              camera={camera}
              selfName={self?.displayName ?? 'Kamu'}
              peers={stagePeers}
              mirror={config?.mirror ?? true}
              filterCssValue={
                config && config.filterId !== 'original' ? filterCss(config.filterId) : undefined
              }
              brightness={config?.brightness ?? 100}
            />

            <Card className={`${isHost ? 'order-4' : 'order-2'} lg:order-2`}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-coral-deep">
                {isHost ? 'Langkah 4' : 'Langkah 2'} · Siap dan mulai
              </p>
              <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-ink">Sesi foto</h2>
                  <p className="mt-1 text-[13px] text-ink-soft">
                    Hitung mundur berjalan serentak di semua peserta yang online.
                  </p>
                </div>
                <span
                  className={cn(
                    'rounded-full px-2.5 py-1 text-[11px] font-semibold',
                    allReady
                      ? 'bg-mint-soft text-mint-deep'
                      : onlineCount >= 2
                        ? 'bg-sun/30 text-ink'
                        : 'bg-paper-deep text-ink-soft',
                  )}
                >
                  {allReady
                    ? 'siap dimulai'
                    : onlineCount >= 2
                      ? 'menunggu semua siap'
                      : 'menunggu teman'}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Button
                  variant={selfReady ? 'secondary' : 'primary'}
                  size="lg"
                  onClick={toggleReady}
                  disabled={!self?.online}
                >
                  {selfReady ? 'Batalkan siap' : 'Saya siap'}
                </Button>
                {isHost ? (
                  <Button size="lg" onClick={requestStart} disabled={onlineCount < 2 || starting}>
                    {starting ? 'Memulai...' : 'Mulai sesi'}
                  </Button>
                ) : null}
              </div>

              <p className="mt-3 text-[12px] leading-relaxed text-ink-soft">
                {selfReady
                  ? isHost
                    ? onlineCount < 2
                      ? 'Kamu sudah siap. Tunggu temanmu bergabung, lalu mulai sesi.'
                      : allReady
                        ? 'Semua peserta sudah siap. Klik mulai sesi untuk menjalankan hitung mundur serempak.'
                        : 'Kamu sudah siap. Kamu bisa menunggu yang lain siap atau tetap mulai lebih awal.'
                    : 'Kamu sudah siap. Tunggu host memulai sesi; halaman akan berpindah otomatis ke kamera.'
                  : isHost
                    ? 'Tandai siap setelah kamera menyala, lalu mulai sesi saat temanmu sudah masuk.'
                    : 'Tandai siap setelah kamera menyala. Host yang akan menekan tombol mulai.'}
              </p>

              {config ? (
                <dl className="mt-4 grid grid-cols-2 gap-3 border-y border-dashed border-line py-4 text-[13px] sm:grid-cols-3">
                  <div>
                    <dt className="text-[11px] uppercase tracking-[0.14em] text-ink-soft">
                      Layout
                    </dt>
                    <dd className="mt-1 font-semibold text-ink">
                      {getLayoutById(config.layoutId).name}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase tracking-[0.14em] text-ink-soft">
                      Jepretan
                    </dt>
                    <dd className="mt-1 font-semibold text-ink">{config.shotsCount} foto</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase tracking-[0.14em] text-ink-soft">
                      Komposisi
                    </dt>
                    <dd className="mt-1 font-semibold text-ink">
                      {COMPOSITION_META[config.compositionMode].label}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase tracking-[0.14em] text-ink-soft">
                      Hitung mundur
                    </dt>
                    <dd className="mt-1 font-semibold text-ink">{config.countdownSeconds} detik</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase tracking-[0.14em] text-ink-soft">Jeda</dt>
                    <dd className="mt-1 font-semibold text-ink">{config.intervalSeconds} detik</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase tracking-[0.14em] text-ink-soft">
                      Filter
                    </dt>
                    <dd className="mt-1 font-semibold text-ink">
                      {FILTER_LIST.find((preset) => preset.id === config.filterId)?.label ??
                        config.filterId}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase tracking-[0.14em] text-ink-soft">
                      Frame
                    </dt>
                    <dd className="mt-1 font-semibold text-ink">
                      {getTemplate(config.templateId)?.name ?? 'Tanpa frame'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase tracking-[0.14em] text-ink-soft">
                      Latar
                    </dt>
                    <dd className="mt-1 break-words font-semibold text-ink">
                      {BACKGROUND_MAP[config.backgroundId]?.name ?? config.backgroundId}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase tracking-[0.14em] text-ink-soft">
                      Bingkai
                    </dt>
                    <dd className="mt-1 font-semibold text-ink">
                      {BORDERS.find((border) => border.id === config.borderId)?.name ??
                        'Tanpa bingkai'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase tracking-[0.14em] text-ink-soft">
                      Cermin
                    </dt>
                    <dd className="mt-1 font-semibold text-ink">
                      {config.mirror ? 'Aktif' : 'Mati'}
                    </dd>
                  </div>
                  {config.eventKind && config.eventKind !== 'none' ? (
                    <div className="col-span-2 sm:col-span-3">
                      <dt className="text-[11px] uppercase tracking-[0.14em] text-ink-soft">
                        Event
                      </dt>
                      <dd className="mt-1 font-semibold text-ink">
                        {resolveEventTitle(config.eventKind, config.eventTitle) ||
                          eventKindLabel(config.eventKind)}
                        {formatEventDate(config.eventDate)
                          ? ` · ${formatEventDate(config.eventDate)}`
                          : ''}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              ) : (
                <p className="mt-4 text-[13px] text-ink-soft" role="status">
                  Menunggu konfigurasi dari room...
                </p>
              )}
            </Card>
          </div>

          <aside className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
            <Card className={`${isHost ? 'order-1' : 'order-4'} lg:order-1`}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-coral-deep">
                  {isHost ? 'Langkah 1 · Bagikan undangan' : 'Info room'}
                </p>
                <button
                  type="button"
                  onClick={leaveRoom}
                  className="-mr-2 inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2 text-[12px] font-semibold text-ink-soft transition-colors hover:bg-paper hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                  <LogOut size={14} strokeWidth={1.5} aria-hidden="true" />
                  Keluar
                </button>
              </div>
              <p className="mt-1 text-[13px] font-semibold text-ink">
                {isHost ? 'Bagikan kode room' : 'Kode room'}
              </p>
              <div className="mt-3 rounded-md border border-dashed border-ink/20 bg-paper-deep/35 p-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-[2.1rem] leading-none tracking-[0.2em] text-ink">
                      {code}
                    </p>
                    {isHost ? (
                      <div className="mt-4 flex flex-wrap gap-2">
                        <Button variant="secondary" size="sm" onClick={() => void copyLink()}>
                          {copied ? (
                            <>
                              <Check size={15} strokeWidth={1.5} aria-hidden="true" />
                              Tersalin
                            </>
                          ) : (
                            <>
                              <Copy size={15} strokeWidth={1.5} aria-hidden="true" />
                              Salin tautan
                            </>
                          )}
                        </Button>
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={buttonStyles('secondary', 'sm')}
                        >
                          <MessageCircle size={15} strokeWidth={1.5} aria-hidden="true" />
                          Bagikan ke WhatsApp
                        </a>
                      </div>
                    ) : null}
                  </div>
                  {isHost ? <QrCode value={shareUrl} size={104} /> : null}
                </div>
              </div>
              <p className="mt-3 text-[13px] leading-relaxed text-ink-soft">
                {isHost
                  ? 'Kirim kode atau tautan ini ke teman-temanmu. Mereka cukup membuka tautannya, menulis nama panggilan, lalu klik siap.'
                  : 'Kamu sudah terhubung ke room ini lewat kode di atas. Tunggu host memulai sesi saat semua peserta sudah siap.'}
              </p>
              {copyError ? (
                <p className="mt-2 break-all text-[12px] text-ink-soft">{copyError}</p>
              ) : null}
            </Card>

            <Card className={`${isHost ? 'order-2' : 'order-5'} lg:order-2`}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-coral-deep">
                {isHost ? 'Langkah 2 · Atur foto' : 'Pengaturan dari host'}
              </p>
              <div className="mt-1 flex items-center justify-between gap-3">
                <h2 className="text-[15px] font-semibold text-ink">Pengaturan room</h2>
                <span className="text-[11px] font-medium text-ink-soft">
                  {isHost ? 'khusus host' : 'hanya bisa diubah host'}
                </span>
              </div>

              {config ? (
                <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4">
                  <div className="col-span-2">
                    <SelectField
                      label="Layout"
                      value={config.layoutId}
                      disabled={dimmed}
                      options={LAYOUTS.map((layout) => ({
                        value: layout.id,
                        label: `${layout.name} · ${layout.cells} foto`,
                      }))}
                      onChange={(value) => {
                        if (!isLayoutId(value)) return
                        const currentTemplate = getTemplate(config.templateId)
                        const keepTemplate =
                          currentTemplate !== null &&
                          isTemplateCompatible(currentTemplate, value) &&
                          compatibleTemplates.some(
                            (template) =>
                              template.id === currentTemplate.id &&
                              isTemplateCompatible(template, value),
                          )
                        updateConfig({
                          layoutId: value,
                          shotsCount: getLayoutById(value).cells,
                          ...(keepTemplate ? {} : { templateId: null }),
                        })
                      }}
                    />
                  </div>
                  <div className="col-span-2">
                    <SelectField
                      label="Komposisi"
                      value={config.compositionMode}
                      disabled={dimmed}
                      hint={COMPOSITION_META[config.compositionMode].hint}
                      options={COMPOSITION_MODES.map((mode) => ({
                        value: mode,
                        label: COMPOSITION_META[mode].label,
                      }))}
                      onChange={(value) => {
                        if (!isCompositionMode(value)) return
                        updateConfig({ compositionMode: value })
                      }}
                    />
                  </div>
                  <SelectField
                    label="Frame"
                    value={config.templateId ?? ''}
                    disabled={dimmed}
                    hint="Hanya frame yang cocok dengan layout."
                    options={[
                      { value: '', label: 'Tanpa frame' },
                      ...compatibleTemplates.map((template) => ({
                        value: template.id,
                        label: template.name,
                      })),
                    ]}
                    onChange={(value) => updateConfig({ templateId: value || null })}
                  />
                  <SelectField
                    label="Bingkai"
                    value={config.borderId ?? ''}
                    disabled={dimmed}
                    options={[
                      { value: '', label: 'Tanpa bingkai' },
                      ...BORDERS.map((border) => ({
                        value: border.id,
                        label: border.name,
                      })),
                    ]}
                    onChange={(value) => updateConfig({ borderId: value || null })}
                  />
                  <SelectField
                    label="Latar"
                    value={config.backgroundId}
                    disabled={dimmed}
                    options={[
                      ...(hasKnownBackground
                        ? []
                        : [{ value: config.backgroundId, label: config.backgroundId }]),
                      ...BACKGROUNDS.map((background) => ({
                        value: background.id,
                        label: background.name,
                      })),
                    ]}
                    onChange={(value) => updateConfig({ backgroundId: value })}
                  />
                  <SelectField
                    label="Filter"
                    value={config.filterId}
                    disabled={dimmed}
                    options={FILTER_LIST.map((preset) => ({
                      value: preset.id,
                      label: preset.label,
                    }))}
                    onChange={(value) =>
                      updateConfig({ filterId: value as RoomConfigUpdate['filterId'] })
                    }
                  />
                  <SelectField
                    label="Hitung mundur"
                    value={String(config.countdownSeconds)}
                    disabled={dimmed}
                    options={Array.from({ length: LIMITS.COUNTDOWN_MAX }, (_, index) => ({
                      value: String(index + 1),
                      label: `${index + 1} detik`,
                    }))}
                    onChange={(value) => updateConfig({ countdownSeconds: Number(value) })}
                  />
                  <SelectField
                    label="Jeda"
                    value={String(config.intervalSeconds)}
                    disabled={dimmed}
                    options={Array.from({ length: LIMITS.INTERVAL_MAX }, (_, index) => ({
                      value: String(index + 1),
                      label: `${index + 1} detik`,
                    }))}
                    onChange={(value) => updateConfig({ intervalSeconds: Number(value) })}
                  />
                  <label className="col-span-2 flex min-h-11 items-center gap-2.5 text-[13px] text-ink">
                    <input
                      type="checkbox"
                      checked={config.mirror}
                      disabled={dimmed}
                      onChange={(event) => updateConfig({ mirror: event.target.checked })}
                      className="h-5 w-5 rounded-[4px] border-line accent-coral"
                    />
                    <span>
                      Pratinjau cermin
                      <span className="block text-[12px] text-ink-soft">
                        Membalik kamera seperti kaca saat menjepret.
                      </span>
                    </span>
                  </label>
                  <label className="col-span-2 flex min-h-11 items-center gap-2.5 text-[13px] text-ink">
                    <input
                      type="checkbox"
                      checked={config.flash !== false}
                      disabled={dimmed}
                      onChange={(event) => updateConfig({ flash: event.target.checked })}
                      className="h-5 w-5 rounded-[4px] border-line accent-coral"
                    />
                    <span>
                      Efek kilat layar
                      <span className="block text-[12px] text-ink-soft">
                        Kilat putih singkat di layar saat rana ditekan.
                      </span>
                    </span>
                  </label>
                  <div className="col-span-2">
                    <label className="flex flex-col gap-2 text-[13px] text-ink">
                      <span className="flex items-center justify-between gap-3">
                        <span className="font-medium">Kecerahan kamera</span>
                        <span className="text-[12px] font-semibold text-ink-soft">
                          {config.brightness ?? 100}%
                        </span>
                      </span>
                      <input
                        type="range"
                        min={50}
                        max={150}
                        step={5}
                        value={config.brightness ?? 100}
                        disabled={dimmed}
                        onChange={(event) =>
                          updateConfig({ brightness: Number(event.target.value) })
                        }
                        className="h-2 w-full cursor-pointer accent-coral disabled:cursor-not-allowed"
                        aria-label="Kecerahan kamera"
                      />
                    </label>
                  </div>
                  <div className="col-span-2 border-t border-dashed border-line pt-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-coral-deep">
                      Mode event
                    </p>
                    <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                      Judul dan tanggal tampil di halaman hasil, editor, dan cetakan 4R.
                    </p>
                  </div>
                  <SelectField
                    label="Jenis event"
                    value={config.eventKind ?? 'none'}
                    disabled={dimmed}
                    options={EVENT_KIND_OPTIONS}
                    onChange={(value) =>
                      updateConfig({ eventKind: value as NonNullable<RoomConfigUpdate['eventKind']> })
                    }
                  />
                  <label className="flex flex-col gap-1.5 text-[13px] text-ink">
                    <span className="font-medium">Tanggal event</span>
                    <input
                      type="date"
                      value={config.eventDate ?? ''}
                      disabled={dimmed}
                      onChange={(event) => updateConfig({ eventDate: event.target.value })}
                      className="h-11 w-full rounded-sm border border-field bg-surface px-3 text-sm text-ink focus:border-ink/50 focus:outline-none disabled:opacity-60"
                    />
                  </label>
                  <label className="col-span-2 flex flex-col gap-1.5 text-[13px] text-ink">
                    <span className="font-medium">Judul event</span>
                    <input
                      type="text"
                      maxLength={60}
                      value={config.eventTitle ?? ''}
                      disabled={dimmed}
                      placeholder={
                        resolveEventTitle(config.eventKind, '') || 'Opsional, mis. Pernikahan Rani & Dimas'
                      }
                      onChange={(event) => updateConfig({ eventTitle: event.target.value })}
                      className="h-11 w-full rounded-sm border border-field bg-surface px-3 text-sm text-ink placeholder:text-ink-soft/70 focus:border-ink/50 focus:outline-none disabled:opacity-60"
                    />
                  </label>
                  <p className="col-span-2 text-[12px] leading-relaxed text-ink-soft">
                    {isHost
                      ? 'Perubahan langsung tersiar ke peserta lain.'
                      : 'Perubahan dari host langsung terlihat di halaman ini.'}
                  </p>
                </div>
              ) : (
                <p className="mt-3 text-[13px] text-ink-soft" role="status">
                  Menunggu konfigurasi dari room...
                </p>
              )}
            </Card>

            {isHost ? (
              <div className="order-6 rounded-lg border border-coral/30 bg-coral-soft/25 p-5 lg:order-3">
                <h2 className="text-[15px] font-semibold text-coral-deep">Remote shutter</h2>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                  Scan QR ini dari HP untuk memicu rana saat sesi berjalan. Tautan ini memuat token
                  host, jadi jangan dibagikan ke peserta lain.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <QrCode
                    value={remoteShutterUrl(code, entry.participantToken)}
                    size={104}
                    label="QR remote shutter"
                    caption="Scan untuk remote"
                  />
                  <Link
                    to={`/remote/${code}?t=${encodeURIComponent(entry.participantToken)}`}
                    className={buttonStyles('secondary', 'sm')}
                  >
                    Buka di HP ini
                  </Link>
                </div>
                <div className="mt-5 border-t border-coral/20 pt-4">
                  <h2 className="text-[15px] font-semibold text-coral-deep">Zona host</h2>
                  <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                    Menutup room akan mengakhiri sesi untuk semua peserta. Kode tidak bisa dipakai
                    lagi.
                  </p>
                  <Button
                    variant="danger"
                    size="sm"
                    className="mt-3"
                    onClick={() => {
                      const sent = send('room.end', {})
                      if (!sent) setLocalError('Koneksi room terputus. Coba lagi sebentar.')
                    }}
                  >
                    Akhiri room
                  </Button>
                  <p className="mt-2 text-[12px] leading-relaxed text-ink-soft">
                    Klik sekali untuk menutup. Peserta akan langsung melihat pemberitahuan room
                    selesai.
                  </p>
                </div>
              </div>
            ) : null}
          </aside>
        </div>

        {config ? (
          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 pt-3 pb-[calc(0.75rem_+_env(safe-area-inset-bottom))] shadow-[0_-12px_30px_-20px_rgba(0,0,0,0.45)] backdrop-blur-md lg:hidden">
            <div className="mx-auto flex max-w-2xl flex-col gap-2">
              <div className="flex items-center justify-between gap-3 text-[12px] text-ink-soft">
                <span className="truncate font-medium text-ink">
                  {onlineCount < 2
                    ? 'Tunggu teman bergabung'
                    : allReady
                      ? 'Semua peserta siap'
                      : selfReady
                        ? 'Kamu sudah siap'
                        : 'Tandai siap setelah kamera menyala'}
                </span>
                <span className="shrink-0">{onlineCount} online</span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant={selfReady ? 'secondary' : 'primary'}
                  size="lg"
                  className="min-w-0 flex-1"
                  onClick={toggleReady}
                  disabled={!self?.online}
                >
                  {selfReady ? 'Batalkan siap' : 'Saya siap'}
                </Button>
                {isHost ? (
                  <Button
                    size="lg"
                    className="min-w-0 flex-1"
                    onClick={requestStart}
                    disabled={onlineCount < 2 || starting}
                  >
                    {starting ? 'Memulai...' : 'Mulai sesi'}
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        <ConfirmDialog
          open={confirmForce}
          title="Belum semua peserta siap"
          description={`${
            notReadyNames.length > 0 ? notReadyNames.join(', ') : 'Ada peserta'
          } belum menandai siap. Kamu tetap bisa memulai sekarang; hitung mundur berjalan untuk semua peserta yang online.`}
          confirmLabel="Mulai sekarang"
          cancelLabel="Tunggu dulu"
          tone="primary"
          onCancel={() => setConfirmForce(false)}
          onConfirm={() => {
            setConfirmForce(false)
            setStarting(true)
            const sent = send('session.start', { force: true })
            if (!sent) {
              setStarting(false)
              setLocalError('Koneksi room terputus. Tunggu tersambung lagi untuk memulai sesi.')
            }
          }}
        />
      </div>
    </>
  )
}
