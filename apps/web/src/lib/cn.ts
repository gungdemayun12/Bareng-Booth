/** Gabungkan kelas kondisional tanpa dependensi tambahan. */
export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ')
}
