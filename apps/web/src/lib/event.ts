import { EVENT_KINDS, type EventKind } from '@barengbooth/shared'

export const EVENT_KIND_LABELS: Record<EventKind, string> = {
  none: 'Tanpa event',
  wedding: 'Pernikahan',
  birthday: 'Ulang tahun',
  party: 'Pesta',
  graduation: 'Wisuda',
  anniversary: 'Anniversary',
}

export const EVENT_KIND_OPTIONS = EVENT_KINDS.map((kind) => ({
  value: kind,
  label: EVENT_KIND_LABELS[kind],
}))

export function isEventKind(value: string): value is EventKind {
  return (EVENT_KINDS as readonly string[]).includes(value)
}

export function eventKindLabel(kind: string | undefined | null): string {
  if (!kind || !isEventKind(kind)) return EVENT_KIND_LABELS.none
  return EVENT_KIND_LABELS[kind]
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

/** Ubah input tanggal `YYYY-MM-DD` menjadi label pendek Bahasa Indonesia. */
export function formatEventDate(value: string | undefined | null): string | undefined {
  const trimmed = value?.trim()
  if (!trimmed) return undefined
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed)
  if (!match) return trimmed
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return trimmed
  return `${day} ${MONTHS[month - 1]} ${year}`
}

/** Judul bawaan untuk mode event berdasarkan jenisnya. */
export function eventDefaultTitle(kind: string | undefined | null): string {
  switch (kind) {
    case 'wedding':
      return 'Pernikahan Kami'
    case 'birthday':
      return 'Selamat Ulang Tahun'
    case 'party':
      return 'Pesta Seru'
    case 'graduation':
      return 'Wisuda'
    case 'anniversary':
      return 'Anniversary'
    default:
      return ''
  }
}

export function resolveEventTitle(kind?: string | null, title?: string | null): string {
  const custom = title?.trim()
  if (custom) return custom
  return eventDefaultTitle(kind)
}
