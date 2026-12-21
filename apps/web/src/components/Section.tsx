import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p
      className={cn(
        'inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-coral-deep',
        className,
      )}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-[2px] bg-coral" />
      {children}
    </p>
  )
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'left',
}: {
  eyebrow?: string
  title: ReactNode
  description?: ReactNode
  align?: 'left' | 'center'
}) {
  return (
    <div className={cn('flex flex-col gap-3', align === 'center' && 'items-center text-center')}>
      {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
      <h2 className="max-w-[24ch] text-balance text-3xl leading-[1.1] tracking-tight sm:text-4xl">
        {title}
      </h2>
      {description ? (
        <p className="max-w-[52ch] text-[15px] leading-relaxed text-ink-soft">{description}</p>
      ) : null}
    </div>
  )
}

/** Kepala halaman dengan pola titik kertas yang sama untuk semua halaman selain landing dan editor. */
export function PageHeader({
  eyebrow,
  title,
  description,
  children,
  aside,
  compact = false,
}: {
  eyebrow?: string
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
  aside?: ReactNode
  compact?: boolean
}) {
  return (
    <header className="relative overflow-hidden border-b border-line bg-surface">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(var(--bb-dot)_1px,transparent_1px)] [background-size:18px_18px] [mask-image:linear-gradient(to_bottom,black,transparent)]"
      />
      <div
        className={cn(
          'container-page relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-10',
          compact ? 'py-6 sm:py-8 lg:py-10' : 'gap-5 py-9 sm:py-12',
        )}
      >
        <div className="flex max-w-[64ch] min-w-0 flex-col gap-3">
          {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
          <h1
            className={cn(
              'max-w-[24ch] text-balance leading-[1.05] tracking-[-0.02em]',
              compact
                ? 'text-2xl sm:text-3xl lg:text-[2.5rem]'
                : 'text-3xl sm:text-4xl lg:text-[2.75rem]',
            )}
          >
            {title}
          </h1>
          {description ? (
            <p className="max-w-[56ch] text-[15px] leading-relaxed text-ink-soft">{description}</p>
          ) : null}
          {children}
        </div>
        {aside ? <div className="min-w-0 shrink-0">{aside}</div> : null}
      </div>
    </header>
  )
}

/** Kartu dasar: permukaan putih, sudut 24 px, dan bayangan stiker (PRD §13.1). */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'rounded-lg border border-line bg-surface p-5 shadow-sticker sm:p-6',
        className,
      )}
    >
      {children}
    </div>
  )
}
