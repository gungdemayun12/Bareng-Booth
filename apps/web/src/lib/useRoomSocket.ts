import { useCallback, useEffect, useRef, useState } from 'react'
import {
  DEFAULT_ROOM_CONFIG,
  LIMITS,
  ServerWsMessageSchema,
  WS_PROTOCOL_VERSION,
  type ClientPayload,
  type ClientWsMessageType,
  type RoomConfig,
  type ServerPayload,
  type ServerWsMessage,
  type SessionPhotoDto,
} from '@barengbooth/shared'

export type RoomConnectionStatus = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'closed'

/** Potret state room yang dikirim server pada pesan `room.state`. */
export type RoomSnapshot = ServerPayload<'room.state'>

/** Jadwal sesi foto yang sudah diterima klien (dari broadcast atau potret room.state). */
export type ScheduledSessionState = ServerPayload<'session.scheduled'>

export interface ShotStatusState {
  uploaded: string[]
  missing: string[]
}

export interface CompletedSessionState {
  sessionId: string
  photos: SessionPhotoDto[]
  config: RoomConfig
}

const MAX_RECONNECT_ATTEMPTS = 5
const PING_INTERVAL_MS = 25_000
const CLOCK_BURST_COUNT = 5
const CLOCK_BURST_GAP_MS = 200
const MAX_PLAUSIBLE_RTT_MS = 5000

function socketUrl(code: string, token: string): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  const query = new URLSearchParams({ token })
  return `${protocol}//${window.location.host}/api/rooms/${encodeURIComponent(code)}/ws?${query.toString()}`
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  if (sorted.length % 2 === 1) return sorted[middle] ?? 0
  return ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2
}

function makePing(): string {
  return JSON.stringify({
    v: WS_PROTOCOL_VERSION,
    id: crypto.randomUUID(),
    ts: Date.now(),
    type: 'ping',
    payload: { clientTime: Date.now() },
  })
}

/**
 * Koneksi WebSocket ke RoomDO.
 * - Sinkronisasi jam: 5 ping beruntun saat terbuka, ambil median offset (FR-SESS-02).
 * - Menyusun ulang potret room, jadwal sesi, status unggahan, dan hasil sesi.
 * - Reconnect otomatis dengan backoff untuk gangguan jaringan biasa.
 */
export type RtcSignalMessage = Extract<
  ServerWsMessage,
  { type: 'rtc.offer' | 'rtc.answer' | 'rtc.ice' }
>

export function useRoomSocket(code: string | null, token: string | null) {
  const [status, setStatus] = useState<RoomConnectionStatus>('idle')
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [closedReason, setClosedReason] = useState<string | null>(null)
  const [clockOffset, setClockOffset] = useState(0)
  const [clockReady, setClockReady] = useState(false)
  const [scheduled, setScheduled] = useState<ScheduledSessionState | null>(null)
  const [shotStatuses, setShotStatuses] = useState<Record<number, ShotStatusState>>({})
  const [complete, setComplete] = useState<CompletedSessionState | null>(null)
  const [sessionNotice, setSessionNotice] = useState<string | null>(null)

  const socketRef = useRef<WebSocket | null>(null)
  const snapshotRef = useRef<RoomSnapshot | null>(null)
  const scheduledRef = useRef<ScheduledSessionState | null>(null)
  const completeRef = useRef<CompletedSessionState | null>(null)
  const offsetRef = useRef(0)
  const rtcListenersRef = useRef<Set<(msg: RtcSignalMessage) => void>>(new Set())
  const shutterListenersRef = useRef<Set<() => void>>(new Set())

  const subscribeRtc = useCallback((listener: (msg: RtcSignalMessage) => void) => {
    rtcListenersRef.current.add(listener)
    return () => {
      rtcListenersRef.current.delete(listener)
    }
  }, [])

  const subscribeShutter = useCallback((listener: () => void) => {
    shutterListenersRef.current.add(listener)
    return () => {
      shutterListenersRef.current.delete(listener)
    }
  }, [])

  const setSnapshotSafe = useCallback(
    (updater: (current: RoomSnapshot | null) => RoomSnapshot | null) => {
      const next = updater(snapshotRef.current)
      snapshotRef.current = next
      setSnapshot(next)
    },
    [],
  )

  const setScheduledSafe = useCallback((next: ScheduledSessionState | null) => {
    scheduledRef.current = next
    setScheduled(next)
  }, [])

  const setCompleteSafe = useCallback((next: CompletedSessionState | null) => {
    completeRef.current = next
    setComplete(next)
  }, [])

  const send = useCallback(
    <T extends ClientWsMessageType>(type: T, payload: ClientPayload<T>): boolean => {
      const socket = socketRef.current
      if (!socket || socket.readyState !== WebSocket.OPEN) return false
      socket.send(
        JSON.stringify({
          v: WS_PROTOCOL_VERSION,
          id: crypto.randomUUID(),
          ts: Date.now(),
          type,
          payload,
        }),
      )
      return true
    },
    [],
  )

  const getServerNow = useCallback((): number => Date.now() + offsetRef.current, [])

  useEffect(() => {
    if (!code || !token) return

    let disposed = false
    let attempt = 0
    let reconnectTimer: number | undefined
    let pingTimer: number | undefined
    const burstTimers: number[] = []
    const clockSamples: number[] = []

    const clearTimers = () => {
      window.clearInterval(pingTimer)
      pingTimer = undefined
      for (const timer of burstTimers.splice(0)) window.clearTimeout(timer)
    }

    const applyServerMessage = (message: ServerWsMessage) => {
      switch (message.type) {
        case 'room.state': {
          const payload = message.payload
          setSnapshotSafe(() => payload)
          setClosedReason(null)
          const active = payload.session
          if (active) {
            if (scheduledRef.current?.sessionId !== active.sessionId) {
              const lastShot = active.shots[active.shots.length - 1]
              const lastAt = lastShot?.at ?? active.startedAt
              const deadline = Math.min(
                lastAt + LIMITS.UPLOAD_DEADLINE_MS,
                active.startedAt + LIMITS.SESSION_MAX_DURATION_MS,
              )
              setShotStatuses({})
              setCompleteSafe(null)
              setScheduledSafe({
                sessionId: active.sessionId,
                config: payload.config,
                shots: active.shots,
                serverTime: Date.now() + offsetRef.current,
                uploadDeadlineMs: deadline,
              })
            }
          } else if (scheduledRef.current) {
            // Sesi yang kita ikuti sudah berakhir saat terputus; halaman akan memulihkan hasilnya.
            setScheduledSafe(null)
            setShotStatuses({})
          }
          break
        }
        case 'participant.joined':
          setSnapshotSafe((current) => {
            if (!current) return current
            const others = current.participants.filter(
              (participant) => participant.key !== message.payload.participant.key,
            )
            return { ...current, participants: [...others, message.payload.participant] }
          })
          break
        case 'participant.left':
          setSnapshotSafe((current) =>
            current
              ? {
                  ...current,
                  participants: current.participants.map((participant) =>
                    participant.key === message.payload.key
                      ? { ...participant, online: false, ready: false }
                      : participant,
                  ),
                }
              : current,
          )
          break
        case 'participant.updated':
          setSnapshotSafe((current) => {
            if (!current) return current
            const patch = message.payload.patch
            return {
              ...current,
              participants: current.participants.map((participant) =>
                participant.key === message.payload.key
                  ? { ...participant, ...patch }
                  : participant,
              ),
              self:
                current.self.key === message.payload.key
                  ? { ...current.self, ...patch }
                  : current.self,
            }
          })
          break
        case 'host.changed':
          setSnapshotSafe((current) => {
            if (!current) return current
            const hostKey = message.payload.hostKey
            return {
              ...current,
              room: { ...current.room, hostKey },
              participants: current.participants.map((participant) => ({
                ...participant,
                role:
                  participant.key === hostKey
                    ? 'host'
                    : participant.role === 'host'
                      ? 'member'
                      : participant.role,
              })),
              self: current.self.key === hostKey ? { ...current.self, role: 'host' } : current.self,
            }
          })
          break
        case 'config.updated':
          setSnapshotSafe((current) =>
            current ? { ...current, config: message.payload.config } : current,
          )
          break
        case 'session.scheduled': {
          setCompleteSafe(null)
          setShotStatuses({})
          setSessionNotice(null)
          setScheduledSafe(message.payload)
          break
        }
        case 'session.arming': {
          const current = scheduledRef.current
          if (current && current.sessionId === message.payload.sessionId) {
            setScheduledSafe({ ...current })
          }
          break
        }
        case 'shot.status': {
          const payload = message.payload
          if (scheduledRef.current?.sessionId === payload.sessionId) {
            setShotStatuses((current) => ({
              ...current,
              [payload.shotIndex]: { uploaded: payload.uploaded, missing: payload.missing },
            }))
          }
          break
        }
        case 'session.capture_complete': {
          const payload = message.payload
          const config =
            scheduledRef.current?.config ?? snapshotRef.current?.config ?? DEFAULT_ROOM_CONFIG
          setScheduledSafe(null)
          setShotStatuses({})
          setCompleteSafe({
            sessionId: payload.sessionId,
            photos: payload.photos,
            config,
          })
          break
        }
        case 'session.failed': {
          setScheduledSafe(null)
          setShotStatuses({})
          setSessionNotice(message.payload.reason || 'Sesi foto berakhir sebelum selesai.')
          break
        }
        case 'room.ended':
          setClosedReason('Host sudah menutup room ini.')
          setSnapshotSafe(() => null)
          break
        case 'kicked':
          setClosedReason('Kamu dikeluarkan dari room oleh host.')
          setSnapshotSafe(() => null)
          break
        case 'pong': {
          const receiveTime = Date.now()
          const clientTime = message.payload.clientTime
          const rtt = receiveTime - clientTime
          if (rtt >= 0 && rtt <= MAX_PLAUSIBLE_RTT_MS) {
            clockSamples.push(message.payload.serverTime - (clientTime + receiveTime) / 2)
            if (clockSamples.length > 12) clockSamples.shift()
            const nextOffset = Math.round(median(clockSamples))
            offsetRef.current = nextOffset
            setClockOffset(nextOffset)
            setClockReady(true)
          }
          break
        }
        case 'rtc.offer':
        case 'rtc.answer':
        case 'rtc.ice': {
          for (const listener of rtcListenersRef.current) listener(message)
          break
        }
        case 'remote.shutter': {
          for (const listener of shutterListenersRef.current) listener()
          break
        }
        case 'error':
          setError(message.payload.message)
          break
        default:
          break
      }
    }

    const connect = () => {
      if (disposed) return
      setStatus(attempt === 0 ? 'connecting' : 'reconnecting')
      clockSamples.length = 0

      let socket: WebSocket
      try {
        socket = new WebSocket(socketUrl(code, token))
      } catch {
        setError('Browser tidak mendukung koneksi room.')
        setStatus('closed')
        return
      }
      socketRef.current = socket

      socket.onopen = () => {
        if (disposed) return
        attempt = 0
        setStatus('open')
        setError(null)
        socket.send(
          JSON.stringify({
            v: WS_PROTOCOL_VERSION,
            id: crypto.randomUUID(),
            ts: Date.now(),
            type: 'hello',
            payload: { participantToken: token },
          }),
        )
        for (let index = 0; index < CLOCK_BURST_COUNT; index += 1) {
          burstTimers.push(
            window.setTimeout(() => {
              if (socket.readyState === WebSocket.OPEN) socket.send(makePing())
            }, index * CLOCK_BURST_GAP_MS),
          )
        }
        pingTimer = window.setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) socket.send(makePing())
        }, PING_INTERVAL_MS)
      }

      socket.onmessage = (event: MessageEvent) => {
        if (typeof event.data !== 'string') return
        let raw: unknown
        try {
          raw = JSON.parse(event.data)
        } catch {
          return
        }
        const parsed = ServerWsMessageSchema.safeParse(raw)
        if (parsed.success) applyServerMessage(parsed.data)
      }

      socket.onerror = () => {
        if (disposed) return
        setError('Koneksi room terganggu. Mencoba menyambung ulang...')
      }

      socket.onclose = (event: CloseEvent) => {
        clearTimers()
        if (disposed) return
        setStatus('closed')

        if (event.code === 1000 || event.code === 4001 || event.code === 4003) {
          if (event.reason) setClosedReason(event.reason)
          return
        }
        if (attempt < MAX_RECONNECT_ATTEMPTS) {
          attempt += 1
          reconnectTimer = window.setTimeout(connect, 700 * attempt)
          return
        }
        setClosedReason(
          'Tidak bisa menyambung ulang ke room. Muat ulang halaman untuk mencoba lagi.',
        )
      }
    }

    connect()

    return () => {
      disposed = true
      window.clearTimeout(reconnectTimer)
      clearTimers()
      const socket = socketRef.current
      socketRef.current = null
      if (socket && socket.readyState <= WebSocket.OPEN) {
        socket.close(1000, 'Meninggalkan halaman room')
      }
    }
  }, [code, token, setCompleteSafe, setScheduledSafe, setSnapshotSafe])

  const clearError = useCallback(() => setError(null), [])
  const clearSessionNotice = useCallback(() => setSessionNotice(null), [])

  return {
    status,
    snapshot,
    error,
    closedReason,
    send,
    clearError,
    clockOffset,
    clockReady,
    getServerNow,
    scheduled,
    shotStatuses,
    complete,
    sessionNotice,
    clearSessionNotice,
    subscribeRtc,
    subscribeShutter,
  }
}
