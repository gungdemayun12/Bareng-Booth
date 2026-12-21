import { Moon, Sun } from 'lucide-react'
import type { Theme } from '@/lib/theme'
import { cn } from '@/lib/cn'

export function ThemeToggle({
  theme,
  onChange,
  className,
}: {
  theme: Theme
  onChange: (theme: Theme) => void
  className?: string
}) {
  const next: Theme = theme === 'dark' ? 'light' : 'dark'
  const label = next === 'dark' ? 'Ganti ke mode gelap' : 'Ganti ke mode terang'
  return (
    <button
      type="button"
      onClick={() => onChange(next)}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-ink/25 bg-surface text-ink transition-colors hover:border-ink hover:bg-paper-deep/60',
        className,
      )}
    >
      {theme === 'dark' ? (
        <Sun size={18} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <Moon size={18} strokeWidth={1.75} aria-hidden="true" />
      )}
    </button>
  )
}
