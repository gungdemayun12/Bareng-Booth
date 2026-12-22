import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { Camera, CameraOff, RefreshCw, UserCheck } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { CameraStatus } from '@/lib/useCamera'
import type { PeerVideoStatus } from '@/lib/useRoomPeerVideo'

interface DualCameraStageProps {
  localVideoRef: RefObject<HTMLVideoElement | null>
  localStream?: MediaStream | null
  cameraStatus: CameraStatus
  cameraMessage: string | null
  onStartCamera: () => void
  mirror: boolean
  filterCssValue?: string
  selfLabel?: string
  partnerName?: string | null
  partnerOnline: boolean
  remoteStream: MediaStream | null
  peerStatus: PeerVideoStatus
  overlay?: ReactNode
  flash?: boolean
  headerTitle?: string
}

export function DualCameraStage({
  localVideoRef,
  localStream = null,
  cameraStatus,
  cameraMessage,
  onStartCamera,
  mirror,
  filterCssValue,
  selfLabel = 'Kamu',
  partnerName,
  partnerOnline,
  remoteStream,
  peerStatus,
  overlay,
  flash = false,
  headerTitle = 'Photobooth bareng, dari mana saja',
}: DualCameraStageProps) {
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null)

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

  useEffect(() => {
    const video = remoteVideoRef.current
    if (!video) return
    if (remoteStream) {
      if (video.srcObject !== remoteStream) {
        video.srcObject = remoteStream
        video.playsInline = true
        video.muted = true
        void video.play().catch(() => undefined)
      }
    } else {
      video.srcObject = null
    }
  }, [remoteStream])

  const localLive = cameraStatus === 'live'
  const remoteLive = Boolean(partnerOnline && remoteStream)

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-sticker">
      <div className="flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-2.5">
        <p className="text-[13px] font-semibold tracking-tight text-coral-deep">{headerTitle}</p>
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold',
            remoteLive
              ? 'bg-mint-soft text-mint-deep'
              : partnerOnline
                ? 'bg-paper-deep text-ink-soft'
                : 'bg-paper text-ink-soft',
          )}
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              remoteLive ? 'bg-mint' : partnerOnline ? 'bg-sun' : 'bg-ink/25',
            )}
          />
          {remoteLive
            ? 'Kamera berdua aktif'
            : partnerOnline
              ? 'Menghubungkan video'
              : 'Menunggu teman'}
        </span>
      </div>

      <div className="relative grid aspect-[4/3] w-full grid-cols-2 divide-x divide-white/15 bg-[#181620] sm:aspect-[16/10]">
        {/* Panel Kiri: Kamera Kamu */}
        <div className="relative h-full w-full overflow-hidden bg-[#181620]">
          <video
            ref={localVideoRef}
            playsInline
            muted
            aria-label="Pratinjau kamera kamu"
            style={filterCssValue ? { filter: filterCssValue } : undefined}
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

          <span className="pointer-events-none absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
            {selfLabel}
          </span>
        </div>

        {/* Panel Kanan: Kamera Teman (Live WebRTC) */}
        <div className="relative h-full w-full overflow-hidden bg-[#1e1d24]">
          <video
            ref={remoteVideoRef}
            playsInline
            muted
            autoPlay
            aria-label={partnerName ? `Pratinjau kamera ${partnerName}` : 'Pratinjau kamera teman'}
            style={filterCssValue ? { filter: filterCssValue } : undefined}
            className={cn(
              'h-full w-full object-cover transition-opacity duration-200 motion-reduce:transition-none',
              mirror && 'scale-x-[-1]',
              remoteLive ? 'opacity-100' : 'opacity-0',
            )}
          />

          {!remoteLive ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-4 text-center text-[#fff8f0]">
              {partnerOnline ? (
                <>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/5">
                    <UserCheck size={18} strokeWidth={1.5} aria-hidden="true" />
                  </span>
                  <p className="text-[13px] font-medium text-[#fff8f0]/85">
                    {peerStatus === 'failed'
                      ? `${partnerName ?? 'Teman'} online (video tertunda)`
                      : `Menghubungkan kamera ${partnerName ?? 'teman'}...`}
                  </p>
                </>
              ) : (
                <p className="text-[13px] font-medium text-[#fff8f0]/75 sm:text-sm">
                  Menunggu temanmu...
                </p>
              )}
            </div>
          ) : null}

          <span className="pointer-events-none absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
            {partnerOnline && partnerName ? partnerName : 'Teman'}
          </span>
        </div>

        {/* Flash & Overlay (hitung mundur di RoomBooth) */}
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
