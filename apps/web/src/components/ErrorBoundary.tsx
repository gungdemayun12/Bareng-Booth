import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button, buttonStyles } from './Button'
import { Logo } from './Logo'
import { reportClientError } from '@/lib/telemetry'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
}

/**
 * Penangkap error render React (PRD T0.9, metrik crash rate < 1%).
 * Fallback sengaja tidak memakai hook/router agar tetap tampil saat pohon komponen rusak.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[BarengBooth] ErrorBoundary menangkap error:', error, info.componentStack)
    reportClientError({
      message: error.message || String(error),
      stack: info.componentStack || error.stack,
      step: 'ErrorBoundary',
    })
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <div className="flex min-h-dvh items-center justify-center bg-paper px-5 py-16">
        <div
          role="alert"
          className="w-full max-w-lg rounded-lg border border-line bg-surface p-6 shadow-sticker sm:p-8"
        >
          <div className="flex items-center gap-2.5">
            <Logo />
            <span className="font-display text-lg font-semibold tracking-tight">BarengBooth</span>
          </div>
          <h1 className="mt-6 text-balance text-3xl leading-tight tracking-tight">
            Ups, ada yang tersangkut di bilik foto.
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
            Fotonya aman di perangkatmu. Muat ulang halaman ini untuk melanjutkan; kalau masih
            muncul, kembali ke beranda lalu coba lagi.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={() => window.location.reload()}>Muat ulang halaman</Button>
            <a href="/" className={buttonStyles('secondary', 'md')}>
              Kembali ke beranda
            </a>
          </div>
        </div>
      </div>
    )
  }
}
