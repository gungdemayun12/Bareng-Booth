import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'

export type CameraStatus = 'idle' | 'starting' | 'live' | 'blocked' | 'unsupported' | 'error'

export interface CameraController {
  status: CameraStatus
  message: string | null
  devices: MediaDeviceInfo[]
  deviceId: string | null
  stream: MediaStream | null
  start: (options?: {
    deviceId?: string | null
    facingMode?: 'user' | 'environment'
  }) => Promise<boolean>
  stop: () => void
  selectDevice: (deviceId: string) => Promise<boolean>
  switchFacing: () => Promise<boolean>
}

export function useCamera(videoRef: RefObject<HTMLVideoElement | null>): CameraController {
  const [status, setStatus] = useState<CameraStatus>('idle')
  const [message, setMessage] = useState<string | null>(null)
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [deviceId, setDeviceId] = useState<string | null>(null)
  const [stream, setStream] = useState<MediaStream | null>(null)

  const streamRef = useRef<MediaStream | null>(null)
  const seqRef = useRef(0)
  const deviceIdRef = useRef<string | null>(null)
  const facingRef = useRef<'user' | 'environment'>('user')

  const releaseStream = useCallback((): void => {
    const currentStream = streamRef.current
    streamRef.current = null
    setStream(null)
    if (currentStream) {
      for (const track of currentStream.getTracks()) track.stop()
    }
    const video = videoRef.current
    if (video) {
      try {
        video.pause()
      } catch {
        // abaikan
      }
      video.srcObject = null
    }
  }, [videoRef])

  const stop = useCallback((): void => {
    seqRef.current += 1
    releaseStream()
    setStatus('idle')
    setMessage(null)
  }, [releaseStream])

  const start = useCallback(
    async (options?: {
      deviceId?: string | null
      facingMode?: 'user' | 'environment'
    }): Promise<boolean> => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setStatus('unsupported')
        setMessage(
          'Browser ini belum mendukung kamera untuk photobooth. Kamu tetap bisa mengunggah foto dari galeri.',
        )
        return false
      }
      const video = videoRef.current
      if (!video) return false

      const nextDeviceId =
        options && 'deviceId' in options ? (options.deviceId ?? null) : deviceIdRef.current
      const nextFacing = options?.facingMode ?? facingRef.current
      deviceIdRef.current = nextDeviceId
      facingRef.current = nextFacing

      const seq = seqRef.current + 1
      seqRef.current = seq
      releaseStream()
      setStatus('starting')
      setMessage(null)

      const videoConstraints: MediaTrackConstraints = nextDeviceId
        ? {
            deviceId: { exact: nextDeviceId },
            width: { ideal: 1280 },
            height: { ideal: 960 },
          }
        : {
            facingMode: nextFacing,
            width: { ideal: 1280 },
            height: { ideal: 960 },
          }

      try {
        const nextStream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false,
        })
        if (seq !== seqRef.current) {
          for (const track of nextStream.getTracks()) track.stop()
          return false
        }
        streamRef.current = nextStream
        setStream(nextStream)
        video.srcObject = nextStream
        video.muted = true
        video.playsInline = true
        await video.play().catch(() => undefined)
        if (seq !== seqRef.current) return false

        const track = nextStream.getVideoTracks()[0]
        const settings = track?.getSettings()
        if (settings?.deviceId) {
          deviceIdRef.current = settings.deviceId
          setDeviceId(settings.deviceId)
        }
        setStatus('live')
        try {
          const list = await navigator.mediaDevices.enumerateDevices()
          if (seq === seqRef.current) {
            setDevices(list.filter((entry) => entry.kind === 'videoinput'))
          }
        } catch {
          // Daftar perangkat opsional; kamera utama tetap jalan.
        }
        return true
      } catch (caught) {
        if (seq !== seqRef.current) return false
        releaseStream()
        const name = caught instanceof DOMException ? caught.name : ''
        if (name === 'NotAllowedError' || name === 'SecurityError') {
          setStatus('blocked')
          setMessage(
            'Izin kamera ditolak. Buka pengaturan situs di browser, izinkan kamera, lalu coba lagi.',
          )
        } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
          if (nextDeviceId) {
            deviceIdRef.current = null
            setDeviceId(null)
            setStatus('idle')
            setMessage('Kamera pilihan tidak tersedia. Coba nyalakan ulang kamera.')
          } else {
            setStatus('error')
            setMessage('Kamera tidak ditemukan di perangkat ini. Kamu tetap bisa mengunggah foto.')
          }
        } else {
          setStatus('error')
          setMessage(
            'Kamera tidak bisa dibuka. Pastikan tidak sedang dipakai aplikasi lain, lalu coba lagi.',
          )
        }
        return false
      }
    },
    [releaseStream, videoRef],
  )

  const selectDevice = useCallback(
    (nextDeviceId: string) => start({ deviceId: nextDeviceId }),
    [start],
  )

  const switchFacing = useCallback(() => {
    const next = facingRef.current === 'user' ? 'environment' : 'user'
    facingRef.current = next
    return start({ deviceId: null, facingMode: next })
  }, [start])

  useEffect(() => {
    return () => {
      seqRef.current += 1
      const stream = streamRef.current
      streamRef.current = null
      if (stream) {
        for (const track of stream.getTracks()) track.stop()
      }
    }
  }, [])

  return { status, message, devices, deviceId, stream, start, stop, selectDevice, switchFacing }
}
