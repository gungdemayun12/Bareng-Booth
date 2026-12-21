import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

const base =
  'inline-flex select-none items-center justify-center gap-2 rounded-md font-semibold transition-[transform,box-shadow,background-color,filter,color] duration-150 motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-55 disabled:shadow-none disabled:active:translate-y-0'

/**
 * Tombol utama bergaya "stiker" (PRD §13.1): border 2 px tinta, sudut membulat,
 * dan bayangan keras di bawah yang hilang saat ditekan. Teks tinta di atas coral
 * dipilih karena kontrasnya ±6:1 (teks putih di atas coral tidak lolos 4.5:1).
 */
const variants: Record<ButtonVariant, string> = {
  primary:
    'border-2 border-ink bg-coral text-on-accent shadow-[0_4px_0_var(--color-hard)] hover:brightness-105 active:translate-y-1 active:shadow-none',
  secondary:
    'border-2 border-ink bg-surface text-ink shadow-[0_2px_0_var(--color-hard)] hover:bg-paper active:translate-y-0.5 active:shadow-none',
  ghost: 'text-ink-soft hover:bg-paper-deep hover:text-ink',
  danger:
    'border-2 border-danger bg-surface text-danger-deep shadow-[0_2px_0_var(--color-danger-deep)] hover:bg-danger/10 active:translate-y-0.5 active:shadow-none',
}

// Target sentuh minimal 44 px (PRD §13.6).
const sizes: Record<ButtonSize, string> = {
  sm: 'h-11 px-4 text-[13px]',
  md: 'h-11 px-5 text-sm',
  lg: 'h-12 px-6 text-[15px]',
}

/** Kelas tombol dipakai ulang untuk `<Link>` dan `<a>` agar tampilannya sama. */
export function buttonStyles(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  extra?: string,
): string {
  return cn(base, variants[variant], sizes[size], extra)
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
}

export function Button({ variant = 'primary', size = 'md', className, ...props }: ButtonProps) {
  return <button className={buttonStyles(variant, size, className)} {...props} />
}
