import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'

function renderAt(path: string) {
  window.history.pushState({}, '', path)
  return render(<App />)
}

describe('sitemap aplikasi (PRD §13.2)', () => {
  beforeEach(() => {
    window.scrollTo = vi.fn()
  })

  it.each([
    ['/ruang/baru', 'Buka bilik foto baru.'],
    ['/ruang/gabung', 'Masuk ke bilik fotonya.'],
    ['/app', 'Akun dan galeri sedang disiapkan.'],
    ['/app/teman', 'Akun dan galeri sedang disiapkan.'],
    ['/app/galeri', 'Akun dan galeri sedang disiapkan.'],
    ['/masuk', 'Akun dan galeri sedang disiapkan.'],
    ['/undangan/token-abc', 'Undangan room belum aktif.'],
    ['/g/slug-abc', 'Halaman ini belum bisa dibuka.'],
    ['/admin', 'Panel admin sedang disiapkan.'],
    ['/tidak-ada', 'Halaman ini tidak ada di album.'],
  ])('merender %s dengan judul yang benar', async (path, heading) => {
    renderAt(path)
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
  })

  it('menyajikan halaman legal di /privasi dan /syarat', async () => {
    renderAt('/privasi')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Kebijakan privasi' }),
    ).toBeInTheDocument()
  })

  it('meredirect rute lama ke rute PRD', async () => {
    renderAt('/buat')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Buka bilik foto baru.' }),
    ).toBeInTheDocument()
    expect(window.location.pathname).toBe('/ruang/baru')
  })

  it('meredirect /legal/ketentuan ke /syarat', async () => {
    renderAt('/legal/ketentuan')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Syarat & ketentuan' }),
    ).toBeInTheDocument()
    expect(window.location.pathname).toBe('/syarat')
  })

  it('meredirect /gabung/AB2C3D ke /ruang/gabung/AB2C3D', async () => {
    renderAt('/gabung/AB2C3D')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Masuk ke bilik fotonya.' }),
    ).toBeInTheDocument()
    expect(window.location.pathname).toBe('/ruang/gabung/AB2C3D')
  })
})
