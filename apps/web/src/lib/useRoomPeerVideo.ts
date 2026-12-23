import { useEffect, useRef, useState } from 'react'
import type { ClientPayload, ClientWsMessageType } from '@barengbooth/shared'
import type { RtcSignalMessage } from './useRoomSocket'

export type PeerVideoStatus = 'idle' | 'connecting' | 'connected' | 'failed'

interface IceServerEntry {
  urls: string | string[]
  username?: string
  credential?: string
}

interface UseRoomPeerVideoOptions {
  enabled: boolean
  roomCode: string | null
  selfKey: string | null
  /** Kunci peserta lain yang online; satu RTCPeerConnection dibuat per kunci. */
  peerKeys: string[]
  localStream: MediaStream | null
  send: <T extends ClientWsMessageType>(type: T, payload: ClientPayload<T>) => boolean
  subscribeRtc: (listener: (msg: RtcSignalMessage) => void) => () => void
}

export interface RoomPeerVideoState {
  remoteStreams: Map<string, MediaStream>
  peerStatuses: Map<string, PeerVideoStatus>
}

const DEFAULT_ICE_SERVERS: IceServerEntry[] = [
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stun.l.google.com:19302' },
]

interface PeerBundle {
  pc: RTCPeerConnection
  transceiver: RTCRtpTransceiver
  polite: boolean
  makingOffer: boolean
  pendingIce: RTCIceCandidateInit[]
}

/**
 * Jaringan video many-to-many untuk room grup.
 * Satu RTCPeerConnection per peserta lain (mesh penuh), negosiasi gaya
 * "perfect negotiation" dengan penentu polite dari perbandingan kunci.
 */
export function useRoomPeerVideo({
  enabled,
  roomCode,
  selfKey,
  peerKeys,
  localStream,
  send,
  subscribeRtc,
}: UseRoomPeerVideoOptions): RoomPeerVideoState {
  const [remoteStreams, setRemoteStreams] = useState<Map<string, MediaStream>>(() => new Map())
  const [peerStatuses, setPeerStatuses] = useState<Map<string, PeerVideoStatus>>(() => new Map())
  const [iceServers, setIceServers] = useState<IceServerEntry[]>([])

  const peersRef = useRef<Map<string, PeerBundle>>(new Map())
  const reconcileRef = useRef<((keys: string[]) => void) | null>(null)
  const syncTracksRef = useRef<(() => void) | null>(null)

  const sendRef = useRef(send)
  sendRef.current = send
  const subscribeRtcRef = useRef(subscribeRtc)
  subscribeRtcRef.current = subscribeRtc
  const localStreamRef = useRef(localStream)
  localStreamRef.current = localStream
  const iceServersRef = useRef(iceServers)
  iceServersRef.current = iceServers
  const peerKeysRef = useRef(peerKeys)
  peerKeysRef.current = peerKeys

  const peerKeySignature = [...peerKeys].sort().join('|')

  useEffect(() => {
    if (!enabled || !roomCode) {
      setIceServers([])
      return
    }
    let cancelled = false
    void (async () => {
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(roomCode)}/turn`)
        if (cancelled) return
        if (!res.ok) {
          setIceServers(DEFAULT_ICE_SERVERS)
          return
        }
        const json = await res.json()
        const servers = json?.iceServers
        setIceServers(
          Array.isArray(servers) && servers.length > 0
            ? (servers as IceServerEntry[])
            : DEFAULT_ICE_SERVERS,
        )
      } catch {
        if (!cancelled) setIceServers(DEFAULT_ICE_SERVERS)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [enabled, roomCode])

  useEffect(() => {
    if (!enabled || !selfKey) return
    if (typeof RTCPeerConnection === 'undefined') return

    const peers = peersRef.current
    peers.clear()

    const config: RTCConfiguration = {
      iceServers: iceServersRef.current.length > 0 ? iceServersRef.current : DEFAULT_ICE_SERVERS,
    }

    const publishStatus = (key: string, status: PeerVideoStatus) => {
      setPeerStatuses((current) => {
        if (current.get(key) === status) return current
        const next = new Map(current)
        next.set(key, status)
        return next
      })
    }

    const publishStream = (key: string, stream: MediaStream | null) => {
      setRemoteStreams((current) => {
        if (!stream) {
          if (!current.has(key)) return current
          const next = new Map(current)
          next.delete(key)
          return next
        }
        if (current.get(key) === stream) return current
        const next = new Map(current)
        next.set(key, stream)
        return next
      })
    }

    const syncTrack = (bundle: PeerBundle) => {
      const track = localStreamRef.current?.getVideoTracks()[0] ?? null
      void bundle.transceiver.sender.replaceTrack(track).catch(() => undefined)
    }

    const sendOffer = async (bundle: PeerBundle, peerKey: string) => {
      const pc = bundle.pc
      if (bundle.makingOffer || pc.signalingState !== 'stable') return
      try {
        bundle.makingOffer = true
        await pc.setLocalDescription()
        if (pc.localDescription?.sdp) {
          sendRef.current('rtc.offer', { to: peerKey, sdp: pc.localDescription.sdp })
        }
      } catch {
        // Abaikan error negosiasi sementara
      } finally {
        bundle.makingOffer = false
      }
    }

    const handleSignal = async (bundle: PeerBundle, peerKey: string, msg: RtcSignalMessage) => {
      const pc = bundle.pc
      try {
        if (msg.type === 'rtc.offer') {
          const collision = bundle.makingOffer || pc.signalingState !== 'stable'
          if (!bundle.polite && collision) return
          await pc.setRemoteDescription({ type: 'offer', sdp: msg.payload.sdp })
          syncTrack(bundle)
          await pc.setLocalDescription()
          if (pc.localDescription?.sdp) {
            sendRef.current('rtc.answer', { to: peerKey, sdp: pc.localDescription.sdp })
          }
          for (const candidate of bundle.pendingIce.splice(0)) {
            await pc.addIceCandidate(candidate).catch(() => undefined)
          }
        } else if (msg.type === 'rtc.answer') {
          if (pc.signalingState === 'have-local-offer') {
            await pc.setRemoteDescription({ type: 'answer', sdp: msg.payload.sdp })
            for (const candidate of bundle.pendingIce.splice(0)) {
              await pc.addIceCandidate(candidate).catch(() => undefined)
            }
          }
        } else if (msg.type === 'rtc.ice') {
          const candidate = msg.payload.candidate as RTCIceCandidateInit
          if (pc.remoteDescription) {
            await pc.addIceCandidate(candidate).catch(() => undefined)
          } else {
            bundle.pendingIce.push(candidate)
          }
        }
      } catch {
        // Abaikan error signaling sementara
      }
    }

    const createPeer = (peerKey: string): PeerBundle => {
      const pc = new RTCPeerConnection(config)
      const transceiver = pc.addTransceiver('video', { direction: 'sendrecv' })
      const bundle: PeerBundle = {
        pc,
        transceiver,
        polite: selfKey < peerKey,
        makingOffer: false,
        pendingIce: [],
      }
      peers.set(peerKey, bundle)
      publishStatus(peerKey, 'connecting')
      syncTrack(bundle)

      pc.onnegotiationneeded = () => {
        void sendOffer(bundle, peerKey)
      }
      pc.onicecandidate = (event) => {
        if (!event.candidate) return
        sendRef.current('rtc.ice', {
          to: peerKey,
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
        publishStream(peerKey, stream)
        publishStatus(peerKey, 'connected')
      }
      pc.onconnectionstatechange = () => {
        const state = pc.connectionState
        if (state === 'connected') {
          publishStatus(peerKey, 'connected')
        } else if (state === 'connecting' || state === 'new') {
          publishStatus(peerKey, 'connecting')
        } else if (state === 'failed') {
          publishStatus(peerKey, 'failed')
          if (bundle.polite) void sendOffer(bundle, peerKey)
        } else if (state === 'disconnected' || state === 'closed') {
          publishStream(peerKey, null)
          publishStatus(peerKey, 'connecting')
        }
      }

      if (bundle.polite) void sendOffer(bundle, peerKey)
      return bundle
    }

    const destroyPeer = (peerKey: string) => {
      const bundle = peers.get(peerKey)
      if (!bundle) return
      bundle.pc.close()
      peers.delete(peerKey)
      publishStream(peerKey, null)
      setPeerStatuses((current) => {
        if (!current.has(peerKey)) return current
        const next = new Map(current)
        next.delete(peerKey)
        return next
      })
    }

    const reconcile = (keys: string[]) => {
      const desired = new Set(keys.filter((key) => key && key !== selfKey))
      for (const key of [...peers.keys()]) {
        if (!desired.has(key)) destroyPeer(key)
      }
      for (const key of desired) {
        if (!peers.has(key)) createPeer(key)
      }
    }

    const unsubscribe = subscribeRtcRef.current((msg) => {
      const from = msg.payload.from
      if (from === selfKey) return
      const bundle = peers.get(from)
      if (!bundle) {
        if (msg.type === 'rtc.offer') {
          void handleSignal(createPeer(from), from, msg)
        }
        return
      }
      void handleSignal(bundle, from, msg)
    })

    reconcileRef.current = reconcile
    syncTracksRef.current = () => {
      for (const bundle of peers.values()) syncTrack(bundle)
    }
    reconcile(peerKeysRef.current)

    return () => {
      unsubscribe()
      for (const bundle of peers.values()) bundle.pc.close()
      peers.clear()
      reconcileRef.current = null
      syncTracksRef.current = null
      setRemoteStreams(new Map())
      setPeerStatuses(new Map())
    }
  }, [enabled, selfKey, iceServers])

  useEffect(() => {
    reconcileRef.current?.(peerKeysRef.current)
  }, [peerKeySignature, enabled, selfKey, iceServers])

  useEffect(() => {
    syncTracksRef.current?.()
  }, [localStream, peerKeySignature])

  return { remoteStreams, peerStatuses }
}
