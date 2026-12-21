import { describe, expect, it } from 'vitest'
import { BACKDROP_LIST, BACKDROP_MAP, applyBackdropToImage, getBackdrop } from './photoBackdrop'
import { createInitialDoc } from './defaults'

describe('latar pas foto', () => {
  it('menyediakan preset studio dengan id unik', () => {
    expect(BACKDROP_LIST.length).toBeGreaterThanOrEqual(6)
    const ids = BACKDROP_LIST.map((preset) => preset.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(BACKDROP_MAP.merah?.name).toBe('Merah')
  })

  it('memisahkan warna studio dan korden', () => {
    const studio = BACKDROP_LIST.filter((preset) => preset.group === 'studio')
    const korden = BACKDROP_LIST.filter((preset) => preset.group === 'korden')
    expect(studio.length).toBeGreaterThanOrEqual(6)
    expect(korden.length).toBeGreaterThanOrEqual(6)
    expect(korden.map((preset) => preset.name)).toContain('Korden Merah')
    expect(korden.every((preset) => preset.swatch.length > 0)).toBe(true)
  })

  it('mengembalikan null untuk id kosong atau tidak dikenal', () => {
    expect(getBackdrop(null)).toBeNull()
    expect(getBackdrop('')).toBeNull()
    expect(getBackdrop('tidak-ada')).toBeNull()
    expect(getBackdrop('biru')?.id).toBe('biru')
  })

  it('dokumen awal memakai latar asli', () => {
    const doc = createInitialDoc({ layoutId: 'strip-1x3' })
    expect(doc.backdropId).toBeNull()
  })

  it('tidak menyentuh foto bila latar tidak dikenal', async () => {
    const fake = { width: 10, height: 10 } as unknown as HTMLCanvasElement
    const result = await applyBackdropToImage(fake, 'tidak-ada')
    expect(result.image).toBe(fake)
    expect(result.personDetected).toBe(true)
  })
})
