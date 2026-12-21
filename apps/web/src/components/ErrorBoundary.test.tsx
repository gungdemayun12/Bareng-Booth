import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ErrorBoundary } from './ErrorBoundary'

function Bomb(): never {
  throw new Error('boom')
}

describe('ErrorBoundary', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('menampilkan fallback saat anak melempar error render', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>,
    )

    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Muat ulang halaman' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Kembali ke beranda' })).toHaveAttribute('href', '/')
    expect(consoleSpy).toHaveBeenCalled()
  })

  it('merender anak seperti biasa saat tidak ada error', () => {
    render(
      <ErrorBoundary>
        <p>aman</p>
      </ErrorBoundary>,
    )

    expect(screen.getByText('aman')).toBeInTheDocument()
  })
})
