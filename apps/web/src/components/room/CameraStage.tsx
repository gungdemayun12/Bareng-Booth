import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { Camera, CameraOff, RefreshCw, UserCheck } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { CameraStatus } from '@/lib/useCamera'
import type { PeerVideoStatus } from '@/lib/useRoomPeerVideo'

export interface StagePeer {
  key: string
  name: string
  online: boolean
  stream: MediaStream | null
  status: PeerVideoStatus
}

interface CameraStageProps {
  localVideoRef: RefObject<HTMLVideoElement | null>
  localStream?: MediaStream | null
  cameraStatus: CameraStatus
  cameraMessage: string | null
  onStartCamera: () => void
  mirror: boolean
  filterCssValue?: string
  brightness?: number
  selfLabel?: string
  peers: StagePeer[]
  overlay?: ReactNode
  flash?: boolean
  headerTitle?: string
}

function PeerVideoTile({
  peer,
  mirror,
  filterStyle,
}: {
  peer: StagePeer
  mirror: boolean
  filterStyle?: string
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    if (peer.stream) {
      if (video.srcObject !== peer.stream) {
        video.srcObject = peer.stream
        video.playsInline = true
        video.muted = true
        void video.play().catch(() => undefined)
      }
    } else {
      video.srcObject = null
    }
  }, [peer.stream])

  const live = Boolean(peer.online && peer.stream)

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#1e1d24]">
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        aria-label={`Pratinjau kamera ${peer.name}`}
        style={filterStyle ? { filter: filterStyle } : undefined}
        className={cn(
          'h-full w-full object-cover transition-opacity duration-200 motion-reduce:transition-none',
          mirror && 'scale-x-[-1]',
          live ? 'opacity-100' : 'opacity-0',
        )}
      />
      {!live ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-4 text-center text-[#fff8f0]">
          {peer.online ? (
            <>
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/5">
                <UserCheck size={17} strokeWidth={1.5} aria-hidden="true" />
              </span>
              <p className="text-[12px] font-medium text-[#fff8f0]/85">
                {peer.status === 'failed'
                  ? `${peer.name} online (video tertunda)`
                  : `Menghubungkan kamera ${peer.name}...`}
              </p>
            </>
          ) : (
            <p className="text-[12px] font-medium text-[#fff8f0]/70">Menunggu {peer.name}...</p>
          )}
        </div>
      ) : null}
      <span className="pointer-events-none absolute bottom-2.5 left-2.5 inline-flex max-w-[calc(100%-1.25rem)] items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
        <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', live ? 'bg-mint' : 'bg-white/40')} />
        <span className="truncate">{peer.name}</span>
      </span>
    </div>
  )
}

export function CameraStage({
  localVideoRef,
  localStream = null,
  cameraStatus,
  cameraMessage,
  onStartCamera,
  mirror,
  filterCssValue,
  brightness = 100,
  selfLabel = 'Kamu',
  peers,
  overlay,
  flash = false,
  headerTitle = 'Photobooth bareng, dari mana saja',
}: CameraStageProps) {
  useEffect(() => {
    const video = localVideoRef.current
    if (!video || !localStream) return
    if (video.srcObject !== localStream) {
      video.srcObject = localStream
      video.playsInline = true
      video.muted = true
      void video.play().catch(() => undefined)
    }
  }, [localVideoRef, localStream])

  const localLive = cameraStatus === 'live'
  const livePeers = peers.filter((peer) => peer.online && peer.stream).length
  const onlinePeers = peers.filter((peer) => peer.online).length

  const filterStyle =
    [filterCssValue, brightness !== 100 ? `brightness(${brightness}%)` : undefined]
      .filter(Boolean)
      .join(' ') || undefined

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-sticker">
      <div className="flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-2.5">
        <p className="text-[13px] font-semibold tracking-tight text-coral-deep">{headerTitle}</p>
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold',
            livePeers > 0
              ? 'bg-mint-soft text-mint-deep'
              : onlinePeers > 0
                ? 'bg-paper-deep text-ink-soft'
                : 'bg-paper text-ink-soft',
          )}
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              livePeers > 0 ? 'bg-mint' : onlinePeers > 0 ? 'bg-sun' : 'bg-ink/25',
            )}
          />
          {livePeers > 0
            ? `${livePeers + 1} kamera aktif`
            : onlinePeers > 0
              ? 'Menghubungkan video'
              : 'Menunggu teman'}
        </span>
      </div>

      <div className="relative grid w-full grid-cols-2 gap-px bg-white/10">
        {/* Panel kamera sendiri */}
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#181620]">
          <video
            ref={localVideoRef}
            playsInline
            muted
            aria-label="Pratinjau kamera kamu"
            style={filterStyle ? { filter: filterStyle } : undefined}
            className={cn(
              'h-full w-full object-cover transition-opacity duration-200 motion-reduce:transition-none',
              mirror && 'scale-x-[-1]',
              localLive ? 'opacity-100' : 'opacity-0',
            )}
          />

          {!localLive ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 px-3 text-center text-[#fff8f0]">
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#fff8f0]/25 bg-white/5">
                {cameraStatus === 'starting' ? (
                  <Camera size={18} strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <CameraOff size={18} strokeWidth={1.5} aria-hidden="true" />
                )}
              </span>
              <p className="max-w-[24ch] text-[12px] leading-snug text-[#fff8f0]/80">
                {cameraStatus === 'starting'
                  ? 'Menyalakan kamera...'
                  : (cameraMessage ?? 'Kamera belum aktif')}
              </p>
              <button
                type="button"
                onClick={onStartCamera}
                disabled={cameraStatus === 'starting'}
                className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#fff8f0]/40 bg-white/10 px-3 text-[12px] font-semibold text-[#fff8f0] transition-colors hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-55"
              >
                <RefreshCw size={13} strokeWidth={1.75} aria-hidden="true" />
                {cameraStatus === 'starting' ? 'Menyiapkan...' : 'Nyalakan'}
              </button>
            </div>
          ) : null}

          <span className="pointer-events-none absolute bottom-2.5 left-2.5 inline-flex max-w-[calc(100%-1.25rem)] items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-mint" />
            <span className="truncate">{selfLabel}</span>
          </span>
        </div>

        {/* Panel peserta lain (mesh WebRTC) */}
        {peers.map((peer) => (
          <PeerVideoTile key={peer.key} peer={peer} mirror={mirror} filterStyle={filterStyle} />
        ))}

        {peers.length === 0 ? (
          <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#1e1d24]">
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-4 text-center text-[#fff8f0]">
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/5">
                <UserCheck size={18} strokeWidth={1.5} aria-hidden="true" />
              </span>
              <p className="text-[13px] font-medium text-[#fff8f0]/75 sm:text-sm">
                Menunggu temanmu bergabung...
              </p>
            </div>
          </div>
        ) : null}

        <div
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-0 bg-paper transition-opacity duration-150 motion-reduce:transition-none',
            flash ? 'opacity-95' : 'opacity-0',
          )}
        />
        {overlay}
      </div>
    </div>
  )
}
