import { del, get, set } from 'idb-keyval'
import {
  EVENT_KINDS,
  getLayoutById,
  isLayoutId,
  type EventKind,
  type FilterId,
  type LayoutId,
} from '@barengbooth/shared'
import { FILTER_PRESETS } from './editor/catalog'

export interface SoloConfig {
  layoutId: LayoutId
  countdownSeconds: number
  intervalSeconds: number
  mirror: boolean
  sound: boolean
  filterId: FilterId
  brightness: number
  flash: boolean
  eventKind: EventKind
  eventTitle: string
  eventDate: string
}

export interface SoloSessionState {
  version: 1
  config: SoloConfig
  shots: (string | null)[]
  liveClips?: (string[] | null)[]
  savedAt: number
}

const STORAGE_KEY = 'barengbooth.solo.v1'

export const DEFAULT_SOLO_CONFIG: SoloConfig = {
  layoutId: 'strip-1x3',
  countdownSeconds: 3,
  intervalSeconds: 1,
  mirror: true,
  sound: true,
  filterId: 'original',
  brightness: 100,
  flash: true,
  eventKind: 'none',
  eventTitle: '',
  eventDate: '',
}

export function normalizeShots(shots: unknown, layoutId: LayoutId): (string | null)[] {
  const cells = getLayoutById(layoutId).cells
  const source = Array.isArray(shots) ? shots : []
  return Array.from({ length: cells }, (_, index) => {
    const value = source[index]
    return typeof value === 'string' && value.startsWith('data:image/') ? value : null
  })
}

export function normalizeLiveClips(
  clips: unknown,
  layoutId: LayoutId,
): (string[] | null)[] {
  const cells = getLayoutById(layoutId).cells
  const source = Array.isArray(clips) ? clips : []
  return Array.from({ length: cells }, (_, index) => {
    const entry = source[index]
    if (!Array.isArray(entry)) return null
    const valid = entry.filter(
      (item): item is string => typeof item === 'string' && item.startsWith('data:image/'),
    )
    return valid.length > 0 ? valid : null
  })
}

export function sanitizeSoloConfig(input: unknown): SoloConfig {
  const raw = (input && typeof input === 'object' ? input : {}) as Partial<SoloConfig>
  const layoutId =
    typeof raw.layoutId === 'string' && isLayoutId(raw.layoutId)
      ? raw.layoutId
      : DEFAULT_SOLO_CONFIG.layoutId
  const filterId =
    typeof raw.filterId === 'string' && raw.filterId in FILTER_PRESETS
      ? (raw.filterId as FilterId)
      : DEFAULT_SOLO_CONFIG.filterId
  const clampInt = (value: unknown, min: number, max: number, fallback: number): number => {
    if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
    return Math.min(max, Math.max(min, Math.round(value)))
  }
  const eventKind: EventKind =
    typeof raw.eventKind === 'string' && (EVENT_KINDS as readonly string[]).includes(raw.eventKind)
      ? (raw.eventKind as EventKind)
      : DEFAULT_SOLO_CONFIG.eventKind
  return {
    layoutId,
    filterId,
    countdownSeconds: clampInt(raw.countdownSeconds, 1, 10, DEFAULT_SOLO_CONFIG.countdownSeconds),
    intervalSeconds: clampInt(raw.intervalSeconds, 1, 10, DEFAULT_SOLO_CONFIG.intervalSeconds),
    mirror: typeof raw.mirror === 'boolean' ? raw.mirror : DEFAULT_SOLO_CONFIG.mirror,
    sound: typeof raw.sound === 'boolean' ? raw.sound : DEFAULT_SOLO_CONFIG.sound,
    brightness: clampInt(raw.brightness, 50, 150, DEFAULT_SOLO_CONFIG.brightness),
    flash: typeof raw.flash === 'boolean' ? raw.flash : DEFAULT_SOLO_CONFIG.flash,
    eventKind,
    eventTitle:
      typeof raw.eventTitle === 'string'
        ? raw.eventTitle.trim().slice(0, 60)
        : DEFAULT_SOLO_CONFIG.eventTitle,
    eventDate:
      typeof raw.eventDate === 'string'
        ? raw.eventDate.trim().slice(0, 20)
        : DEFAULT_SOLO_CONFIG.eventDate,
  }
}

export async function loadSoloSession(): Promise<SoloSessionState | null> {
  try {
    const saved = await get<SoloSessionState>(STORAGE_KEY)
    if (!saved || typeof saved !== 'object' || saved.version !== 1) return null
    const config = sanitizeSoloConfig(saved.config)
    return {
      version: 1,
      config,
      shots: normalizeShots(saved.shots, config.layoutId),
      liveClips: normalizeLiveClips(saved.liveClips, config.layoutId),
      savedAt: typeof saved.savedAt === 'number' ? saved.savedAt : 0,
    }
  } catch {
    return null
  }
}

export async function saveSoloSession(
  config: SoloConfig,
  shots: (string | null)[],
  liveClips?: (string[] | null)[],
): Promise<void> {
  try {
    await set(STORAGE_KEY, {
      version: 1,
      config: sanitizeSoloConfig(config),
      shots,
      liveClips,
      savedAt: Date.now(),
    } satisfies SoloSessionState)
  } catch {
    // Kuota IndexedDB bisa habis; sesi tetap berjalan di memori.
  }
}

export async function clearSoloSession(): Promise<void> {
  try {
    await del(STORAGE_KEY)
  } catch {
    // abaikan
  }
}
