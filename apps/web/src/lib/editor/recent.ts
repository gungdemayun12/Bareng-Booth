const STORAGE_KEY = 'barengbooth.templates.recent.v1'
const MAX_RECENT = 8

export function loadRecentTemplates(): string[] {
  try {
    if (typeof localStorage === 'undefined') return []
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is string => typeof item === 'string').slice(0, MAX_RECENT)
  } catch {
    return []
  }
}

export function pushRecentTemplate(templateId: string): string[] {
  const next = [templateId, ...loadRecentTemplates().filter((item) => item !== templateId)].slice(
    0,
    MAX_RECENT,
  )
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    }
  } catch {
    // Penyimpanan lokal bisa diblokir; daftar "sering dipakai" cukup hidup di memori.
  }
  return next
}
