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

const TURN_TIMEOUT_MS = 2500
const ICE_RETRY_DELAYS = [800, 1600, 3200]
const MAX_BUFFERED_SIGNALS = 200

interface PeerBundle {
  pc: RTCPeerConnection
  /** Diisi saat offer pertama: transceiver dibuat sendiri oleh initiator, atau mengikuti m-line offer di answerer. */
  transceiver: RTCRtpTransceiver | null
  remoteStream: MediaStream
  /** Hanya sisi dengan kunci lebih kecil yang boleh memulai offer. */
  initiator: boolean
  chain: Promise<void>
  pendingIce: RTCIceCandidateInit[]
  retryTimer: number | null
  retryCount: number
  makingOffer: boolean
}

/**
 * Jaringan video many-to-many untuk room grup.
 * Satu RTCPeerConnection per peserta lain (mesh penuh) dengan negosiasi
 * deterministik: hanya kunci lebih kecil yang mengirim offer sehingga tidak
 * pernah terjadi glare. Konfigurasi ICE diambil sekali per sesi dan tidak
 * pernah membuat ulang peer connection yang sedang bernegosiasi.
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

  const sendRef = useRef(send)
  sendRef.current = send
  const subscribeRtcRef = useRef(subscribeRtc)
  subscribeRtcRef.current = subscribeRtc
  const localStreamRef = useRef(localStream)
  localStreamRef.current = localStream
  const peerKeysRef = useRef(peerKeys)
  peerKeysRef.current = peerKeys
  const reconcileRef = useRef<((keys: string[]) => void) | null>(null)
  const syncTracksRef = useRef<(() => void) | null>(null)

  const peerKeySignature = [...peerKeys].sort().join('|')

  useEffect(() => {
    if (!enabled || !selfKey) return
    if (typeof RTCPeerConnection === 'undefined') return

    const ownKey = selfKey
    const peers = new Map<string, PeerBundle>()
    const pendingSignals: RtcSignalMessage[] = []
    let disposed = false
    let iceReady = false
    let iceServers: IceServerEntry[] = DEFAULT_ICE_SERVERS
    const controller = new AbortController()
    let turnTimer: number | null = null

    const publishStatus = (key: string, status: PeerVideoStatus) => {
      if (disposed) return
      setPeerStatuses((current) => {
        if (current.get(key) === status) return current
        const next = new Map(current)
        next.set(key, status)
        return next
      })
    }

    const publishStream = (key: string, stream: MediaStream | null) => {
      if (disposed) return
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

    const enqueue = (bundle: PeerBundle, task: () => Promise<void>) => {
      bundle.chain = bundle.chain.then(() => task()).catch(() => undefined)
    }

    const clearRetry = (bundle: PeerBundle) => {
      if (bundle.retryTimer !== null) {
        window.clearTimeout(bundle.retryTimer)
        bundle.retryTimer = null
      }
    }

    const syncTrack = async (bundle: PeerBundle) => {
      if (!bundle.transceiver) return
      const track = localStreamRef.current?.getVideoTracks()[0] ?? null
      if (bundle.transceiver.sender.track === track) return
      try {
        await bundle.transceiver.sender.replaceTrack(track)
      } catch {
        // Track bisa berakhir saat kamera dimatikan; negosiasi tetap jalan.
      }
    }

    const flushPendingIce = async (bundle: PeerBundle) => {
      if (!bundle.pc.remoteDescription) return
      const queued = bundle.pendingIce.splice(0)
      for (const candidate of queued) {
        try {
          await bundle.pc.addIceCandidate(candidate)
        } catch {
          // Candidate usang diabaikan.
        }
      }
    }

    const makeOffer = async (bundle: PeerBundle, peerKey: string, iceRestart: boolean) => {
      if (disposed || !iceReady) return
      const pc = bundle.pc
      if (bundle.makingOffer || pc.signalingState !== 'stable') return
      bundle.makingOffer = true
      try {
        await syncTrack(bundle)
        if (disposed || pc.signalingState !== 'stable') return
        const offer = await pc.createOffer(iceRestart ? { iceRestart: true } : undefined)
        if (disposed || pc.signalingState !== 'stable') return
        await pc.setLocalDescription(offer)
        if (disposed || !pc.localDescription?.sdp) return
        sendRef.current('rtc.offer', { to: peerKey, sdp: pc.localDescription.sdp })
      } catch {
        // Gagal membuat offer sementara; koneksi akan mencoba lagi saat failed.
      } finally {
        bundle.makingOffer = false
      }
    }

    const handleFailure = (bundle: PeerBundle, peerKey: string) => {
      if (disposed) return
      if (!bundle.initiator) {
        publishStatus(peerKey, 'failed')
        return
      }
      if (bundle.retryTimer !== null) return
      if (bundle.retryCount >= ICE_RETRY_DELAYS.length) {
        publishStatus(peerKey, 'failed')
        return
      }
      const delay = ICE_RETRY_DELAYS[bundle.retryCount] ?? 3200
      bundle.retryCount += 1
      publishStatus(peerKey, 'connecting')
      bundle.retryTimer = window.setTimeout(() => {
        bundle.retryTimer = null
        if (disposed) return
        enqueue(bundle, () => makeOffer(bundle, peerKey, true))
      }, delay)
    }

    const handleSignal = async (peerKey: string, msg: RtcSignalMessage) => {
      if (disposed || !iceReady) return
      let bundle = peers.get(peerKey)
      if (!bundle) {
        if (msg.type !== 'rtc.offer') return
        bundle = createPeer(peerKey)
      }
      const pc = bundle.pc

      if (msg.type === 'rtc.offer') {
        if (pc.signalingState !== 'stable') return
        publishStatus(peerKey, 'connecting')
        await pc.setRemoteDescription({ type: 'offer', sdp: msg.payload.sdp })
        const transceiver =
          pc.getTransceivers().find((item) => item.mid !== null) ?? pc.getTransceivers()[0] ?? null
        if (!transceiver) return
        transceiver.direction = 'sendrecv'
        bundle.transceiver = transceiver
        await syncTrack(bundle)
        await flushPendingIce(bundle)
        const answer = await pc.createAnswer()
        if (disposed || (pc.signalingState as string) !== 'have-remote-offer') return
        await pc.setLocalDescription(answer)
        if (disposed || !pc.localDescription?.sdp) return
        sendRef.current('rtc.answer', { to: peerKey, sdp: pc.localDescription.sdp })
        return
      }

      if (msg.type === 'rtc.answer') {
        if (pc.signalingState !== 'have-local-offer') return
        await pc.setRemoteDescription({ type: 'answer', sdp: msg.payload.sdp })
        await flushPendingIce(bundle)
        return
      }

      const candidate = msg.payload.candidate as RTCIceCandidateInit
      if (!candidate?.candidate) return
      if (!pc.remoteDescription) {
        bundle.pendingIce.push(candidate)
        return
      }
      try {
        await pc.addIceCandidate(candidate)
      } catch {
        // Candidate usang diabaikan.
      }
    }

    const handleRemoteSignal = (msg: RtcSignalMessage) => {
      const from = msg.payload.from
      if (!from || from === ownKey) return
      if (!iceReady) {
        if (pendingSignals.length < MAX_BUFFERED_SIGNALS) pendingSignals.push(msg)
        return
      }
      let bundle = peers.get(from)
      if (!bundle) {
        if (msg.type !== 'rtc.offer') return
        bundle = createPeer(from)
      }
      enqueue(bundle, () => handleSignal(from, msg))
    }

    function createPeer(peerKey: string): PeerBundle {
      const pc = new RTCPeerConnection({ iceServers })
      const initiator = ownKey < peerKey
      // Answerer tidak menambah transceiver sendiri: transceiver dibuat dari m-line
      // offer agar tidak muncul m-line ganda recvonly.
      const transceiver = initiator ? pc.addTransceiver('video', { direction: 'sendrecv' }) : null
      const bundle: PeerBundle = {
        pc,
        transceiver,
        remoteStream: new MediaStream(),
        initiator,
        chain: Promise.resolve(),
        pendingIce: [],
        retryTimer: null,
        retryCount: 0,
        makingOffer: false,
      }
      peers.set(peerKey, bundle)
      publishStatus(peerKey, 'connecting')
      void syncTrack(bundle)

      pc.onicecandidate = (event) => {
        if (disposed || !event.candidate?.candidate) return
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
        if (disposed) return
        if (!bundle.remoteStream.getTracks().some((track) => track.id === event.track.id)) {
          bundle.remoteStream.addTrack(event.track)
        }
        publishStream(peerKey, bundle.remoteStream)
        if (
          pc.connectionState === 'connected' ||
          pc.iceConnectionState === 'connected' ||
          pc.iceConnectionState === 'completed'
        ) {
          publishStatus(peerKey, 'connected')
        }
      }

      pc.onconnectionstatechange = () => {
        const state = pc.connectionState
        if (state === 'connected') {
          bundle.retryCount = 0
          clearRetry(bundle)
          publishStatus(peerKey, 'connected')
        } else if (state === 'connecting' || state === 'new') {
          publishStatus(peerKey, 'connecting')
        } else if (state === 'failed') {
          handleFailure(bundle, peerKey)
        } else if (state === 'disconnected') {
          // Jangan hapus stream: koneksi sering pulih sendiri dan flicker dicegah.
          publishStatus(peerKey, 'connecting')
        }
      }

      pc.oniceconnectionstatechange = () => {
        const state = pc.iceConnectionState
        if (state === 'connected' || state === 'completed') {
          bundle.retryCount = 0
          clearRetry(bundle)
          publishStatus(peerKey, 'connected')
        } else if (state === 'failed') {
          handleFailure(bundle, peerKey)
        } else if (state === 'disconnected') {
          publishStatus(peerKey, 'connecting')
        }
      }

      if (bundle.initiator) {
        enqueue(bundle, () => makeOffer(bundle, peerKey, false))
      }
      return bundle
    }

    const destroyPeer = (peerKey: string) => {
      const bundle = peers.get(peerKey)
      if (!bundle) return
      clearRetry(bundle)
      peers.delete(peerKey)
      bundle.pc.onicecandidate = null
      bundle.pc.ontrack = null
      bundle.pc.onconnectionstatechange = null
      bundle.pc.oniceconnectionstatechange = null
      bundle.pc.close()
      publishStream(peerKey, null)
      if (!disposed) {
        setPeerStatuses((current) => {
          if (!current.has(peerKey)) return current
          const next = new Map(current)
          next.delete(peerKey)
          return next
        })
      }
    }

    const reconcile = (keys: string[]) => {
      if (disposed || !iceReady) return
      const desired = new Set(keys.filter((key) => key && key !== ownKey))
      for (const key of [...peers.keys()]) {
        if (!desired.has(key)) destroyPeer(key)
      }
      for (const key of desired) {
        if (!peers.has(key)) createPeer(key)
      }
    }

    const flushBufferedSignals = () => {
      if (disposed || !iceReady) return
      const queued = pendingSignals.splice(0)
      for (const msg of queued) handleRemoteSignal(msg)
    }

    const finishIce = (servers: IceServerEntry[]) => {
      if (iceReady || disposed) return
      iceReady = true
      iceServers = servers
      if (turnTimer !== null) {
        window.clearTimeout(turnTimer)
        turnTimer = null
      }
      reconcile(peerKeysRef.current)
      flushBufferedSignals()
    }

    const unsubscribe = subscribeRtcRef.current(handleRemoteSignal)
    reconcileRef.current = reconcile
    syncTracksRef.current = () => {
      for (const bundle of peers.values()) void syncTrack(bundle)
    }

    if (!roomCode) {
      finishIce(DEFAULT_ICE_SERVERS)
    } else {
      turnTimer = window.setTimeout(() => {
        turnTimer = null
        controller.abort()
        finishIce(DEFAULT_ICE_SERVERS)
      }, TURN_TIMEOUT_MS)
      void (async () => {
        let servers: IceServerEntry[] = DEFAULT_ICE_SERVERS
        try {
          const res = await fetch(`/api/rooms/${encodeURIComponent(roomCode)}/turn`, {
            signal: controller.signal,
          })
          if (res.ok) {
            const json = await res.json()
            const list = json?.iceServers
            if (Array.isArray(list) && list.length > 0) {
              servers = list as IceServerEntry[]
            }
          }
        } catch {
          // Timeout atau fetch gagal: pakai STUN default.
        }
        finishIce(servers)
      })()
    }

    return () => {
      disposed = true
      unsubscribe()
      if (turnTimer !== null) {
        window.clearTimeout(turnTimer)
        turnTimer = null
      }
      controller.abort()
      for (const bundle of peers.values()) {
        clearRetry(bundle)
        bundle.pc.onicecandidate = null
        bundle.pc.ontrack = null
        bundle.pc.onconnectionstatechange = null
        bundle.pc.oniceconnectionstatechange = null
        bundle.pc.close()
      }
      peers.clear()
      reconcileRef.current = null
      syncTracksRef.current = null
      setRemoteStreams(new Map())
      setPeerStatuses(new Map())
    }
  }, [enabled, selfKey, roomCode])

  useEffect(() => {
    reconcileRef.current?.(peerKeysRef.current)
  }, [peerKeySignature, enabled, selfKey, roomCode])

  useEffect(() => {
    syncTracksRef.current?.()
  }, [localStream, peerKeySignature])

  return { remoteStreams, peerStatuses }
}
