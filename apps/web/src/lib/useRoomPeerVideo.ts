import { useEffect, useRef, useState } from 'react'
import type { ClientPayload, ClientWsMessageType } from '@barengbooth/shared'
import type { RtcSignalMessage } from './useRoomSocket'

export type PeerVideoStatus = 'idle' | 'connecting' | 'connected' | 'failed'

interface UseRoomPeerVideoOptions {
  enabled: boolean
  selfKey: string | null
  partnerKey: string | null
  partnerOnline: boolean
  localStream: MediaStream | null
  send: <T extends ClientWsMessageType>(type: T, payload: ClientPayload<T>) => boolean
  subscribeRtc: (listener: (msg: RtcSignalMessage) => void) => () => void
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
}

/**
 * Mengelola koneksi WebRTC peer-to-peer untuk menampilkan pratinjau kamera pasangan
 * secara real-time berdampingan di lobby dan saat sesi jepret.
 */
export function useRoomPeerVideo({
  enabled,
  selfKey,
  partnerKey,
  partnerOnline,
  localStream,
  send,
  subscribeRtc,
}: UseRoomPeerVideoOptions): { remoteStream: MediaStream | null; peerStatus: PeerVideoStatus } {
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null)
  const [peerStatus, setPeerStatus] = useState<PeerVideoStatus>('idle')

  const pcRef = useRef<RTCPeerConnection | null>(null)
  const makingOfferRef = useRef(false)
  const ignoreOfferRef = useRef(false)
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([])
  const localStreamRef = useRef<MediaStream | null>(localStream)
  localStreamRef.current = localStream

  useEffect(() => {
    if (!enabled || !selfKey || !partnerKey || !partnerOnline) {
      if (pcRef.current) {
        pcRef.current.close()
        pcRef.current = null
      }
      pendingIceRef.current = []
      setRemoteStream(null)
      setPeerStatus('idle')
      return
    }

    if (typeof RTCPeerConnection === 'undefined') {
      setPeerStatus('failed')
      return
    }

    const polite = selfKey < partnerKey
    const pc = new RTCPeerConnection(RTC_CONFIG)
    pcRef.current = pc
    setPeerStatus('connecting')

    // Selalu siapkan transceiver sendrecv agar jalur video dua arah siap
    // meskipun kamera lokal baru dinyalakan beberapa detik setelah bergabung.
    const videoTransceiver = pc.addTransceiver('video', { direction: 'sendrecv' })

    const syncLocalTrack = (stream: MediaStream | null) => {
      const videoTrack = stream?.getVideoTracks()[0] ?? null
      void videoTransceiver.sender.replaceTrack(videoTrack).catch(() => undefined)
    }

    syncLocalTrack(localStreamRef.current)

    const sendOffer = async () => {
      if (makingOfferRef.current) return
      try {
        makingOfferRef.current = true
        await pc.setLocalDescription()
        if (pc.localDescription?.sdp) {
          send('rtc.offer', { to: partnerKey, sdp: pc.localDescription.sdp })
        }
      } catch {
        // Abaikan error negosiasi sementara
      } finally {
        makingOfferRef.current = false
      }
    }

    pc.onnegotiationneeded = () => {
      void sendOffer()
    }

    pc.onicecandidate = (event) => {
      if (!event.candidate) return
      send('rtc.ice', {
        to: partnerKey,
        candidate: {
          candidate: event.candidate.candidate,
          sdpMid: event.candidate.sdpMid,
          sdpMLineIndex: event.candidate.sdpMLineIndex,
          usernameFragment: event.candidate.usernameFragment,
        },
      })
    }

    pc.ontrack = (event) => {
      const stream = event.streams[0] ?? new MediaStream([event.track])
      setRemoteStream(stream)
      setPeerStatus('connected')
    }

    pc.onconnectionstatechange = () => {
      const state = pc.connectionState
      if (state === 'connected') {
        setPeerStatus('connected')
      } else if (state === 'connecting' || state === 'new') {
        setPeerStatus('connecting')
      } else if (state === 'failed') {
        setPeerStatus('failed')
        if (polite) void sendOffer()
      } else if (state === 'disconnected' || state === 'closed') {
        setRemoteStream(null)
        setPeerStatus('connecting')
      }
    }

    const unsubscribe = subscribeRtc((msg) => {
      if (msg.payload.from !== partnerKey) return
      void (async () => {
        try {
          if (msg.type === 'rtc.offer') {
            const offerCollision =
              makingOfferRef.current || pc.signalingState !== 'stable'
            ignoreOfferRef.current = !polite && offerCollision
            if (ignoreOfferRef.current) return
            await pc.setRemoteDescription({ type: 'offer', sdp: msg.payload.sdp })
            syncLocalTrack(localStreamRef.current)
            await pc.setLocalDescription()
            if (pc.localDescription?.sdp) {
              send('rtc.answer', { to: partnerKey, sdp: pc.localDescription.sdp })
            }
            for (const candidate of pendingIceRef.current.splice(0)) {
              await pc.addIceCandidate(candidate).catch(() => undefined)
            }
          } else if (msg.type === 'rtc.answer') {
            if (pc.signalingState === 'have-local-offer') {
              await pc.setRemoteDescription({ type: 'answer', sdp: msg.payload.sdp })
              for (const candidate of pendingIceRef.current.splice(0)) {
                await pc.addIceCandidate(candidate).catch(() => undefined)
              }
            }
          } else if (msg.type === 'rtc.ice') {
            try {
              if (pc.remoteDescription) {
                await pc.addIceCandidate(msg.payload.candidate)
              } else {
                pendingIceRef.current.push(msg.payload.candidate)
              }
            } catch {
              // Abaikan ICE candidate terlambat
            }
          }
        } catch {
          // Abaikan error signaling sementara
        }
      })()
    })

    // Inisiasi offer awal dari pihak polite jika belum ada negosiasi
    if (polite) {
      void sendOffer()
    }

    return () => {
      unsubscribe()
      pc.close()
      if (pcRef.current === pc) pcRef.current = null
      pendingIceRef.current = []
      setRemoteStream(null)
    }
  }, [enabled, selfKey, partnerKey, partnerOnline, send, subscribeRtc])

  // Ganti track video lokal di transceiver sendrecv tanpa perlu memutus koneksi
  useEffect(() => {
    const pc = pcRef.current
    if (!pc || !localStream) return
    const videoTrack = localStream.getVideoTracks()[0] ?? null
    const videoTransceiver = pc.getTransceivers().find((t) => t.sender.track?.kind === 'video' || t.receiver.track?.kind === 'video')
    if (videoTransceiver) {
      void videoTransceiver.sender.replaceTrack(videoTrack).catch(() => undefined)
    }
  }, [localStream])

  return { remoteStream, peerStatus }
}
