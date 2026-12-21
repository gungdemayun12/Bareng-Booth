import { cn } from '@/lib/cn'

/** Ikon bilik foto: strip dua panel dengan dua titik orang dan lampu kilat mentari. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      aria-hidden="true"
      className={cn('h-9 w-9 shrink-0', className)}
      fill="none"
    >
      <rect
        x="2"
        y="2"
        width="36"
        height="36"
        rx="11"
        fill="#ff6b5e"
        stroke="#1f1b2d"
        strokeWidth="2.5"
      />
      <rect x="9.5" y="7.5" width="21" height="11" rx="3.2" fill="#fff8f0" />
      <circle cx="15.5" cy="13" r="2.1" fill="#1f1b2d" />
      <circle cx="24.5" cy="13" r="2.1" fill="#1f1b2d" />
      <rect x="9.5" y="21.5" width="21" height="11" rx="3.2" fill="#1f1b2d" />
      <circle cx="15.5" cy="27" r="2.1" fill="#fff8f0" />
      <circle cx="24.5" cy="27" r="2.1" fill="#fff8f0" />
      <circle cx="31.5" cy="8.5" r="3.4" fill="#ffc857" stroke="#1f1b2d" strokeWidth="2" />
    </svg>
  )
}

export function LogoLockup({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <Logo />
      <span
        className={cn(
          'font-display text-[1.28rem] font-semibold leading-none tracking-[-0.01em]',
          light ? 'text-white' : 'text-ink',
        )}
      >
        BarengBooth
      </span>
    </span>
  )
}
