import { describe, expect, it } from 'vitest'
import {
  ClientWsMessageSchema,
  DEFAULT_ROOM_CONFIG,
  LAYOUTS,
  RoomConfigSchema,
  WS_PROTOCOL_VERSION,
  defaultConfigForLayout,
  getLayoutGeometry,
  mergeRoomConfig,
} from './index'

describe('layouts', () => {
  it('setiap layout punya jumlah sel = cols * rows dan id unik', () => {
    const ids = new Set<string>()
    for (const layout of LAYOUTS) {
      expect(layout.cells).toBe(layout.cols * layout.rows)
      expect(ids.has(layout.id)).toBe(false)
      ids.add(layout.id)
    }
  })

  it('geometri sel berada di dalam kanvas dan tidak tumpang tindih', () => {
    for (const layout of LAYOUTS) {
      const geometry = getLayoutGeometry(layout.id)
      expect(geometry.cells).toHaveLength(layout.cells)
      for (const cell of geometry.cells) {
        expect(cell.x).toBeGreaterThanOrEqual(0)
        expect(cell.y).toBeGreaterThanOrEqual(0)
        expect(cell.x + cell.width).toBeLessThanOrEqual(layout.canvasWidth)
        expect(cell.y + cell.height).toBeLessThanOrEqual(layout.canvasHeight)
        expect(cell.width).toBeGreaterThan(0)
        expect(cell.height).toBeGreaterThan(0)
      }
    }
  })

  it('duo-2x1 menempatkan dua sel berdampingan', () => {
    const geometry = getLayoutGeometry('duo-2x1')
    const [first, second] = geometry.cells
    expect(first && second).toBeTruthy()
    expect(first!.y).toBe(second!.y)
    expect(second!.x).toBeGreaterThan(first!.x)
  })
})

describe('RoomConfigSchema', () => {
  it('config default valid', () => {
    expect(RoomConfigSchema.safeParse(DEFAULT_ROOM_CONFIG).success).toBe(true)
  })

  it('menolak jumlah shot yang tidak sesuai layout', () => {
    const result = RoomConfigSchema.safeParse({
      ...DEFAULT_ROOM_CONFIG,
      layoutId: 'strip-1x4',
      shotsCount: 3,
    })
    expect(result.success).toBe(false)
  })

  it('defaultConfigForLayout menyesuaikan jumlah shot', () => {
    for (const layout of LAYOUTS) {
      const config = defaultConfigForLayout(layout.id)
      expect(config.shotsCount).toBe(layout.cells)
      expect(RoomConfigSchema.safeParse(config).success).toBe(true)
    }
  })

  it('mergeRoomConfig memvalidasi hasil gabungan', () => {
    const merged = mergeRoomConfig(DEFAULT_ROOM_CONFIG, { countdownSeconds: 5 })
    expect(merged.countdownSeconds).toBe(5)
    expect(() => mergeRoomConfig(DEFAULT_ROOM_CONFIG, { layoutId: 'grid-2x2' })).toThrow()
  })
})

describe('protokol WebSocket (PRD §9.3)', () => {
  const base = { v: WS_PROTOCOL_VERSION, id: 'c_1', ts: 1766220000000 }

  it('menerima hello dengan participantToken dan displayName opsional', () => {
    const withName = ClientWsMessageSchema.safeParse({
      ...base,
      type: 'hello',
      payload: { participantToken: 'token-peserta-panjang', displayName: 'Kirana' },
    })
    const withoutName = ClientWsMessageSchema.safeParse({
      ...base,
      type: 'hello',
      payload: { participantToken: 'token-peserta-panjang' },
    })
    expect(withName.success).toBe(true)
    expect(withoutName.success).toBe(true)
  })

  it('menolak hello dengan field lama `token` atau property asing', () => {
    expect(
      ClientWsMessageSchema.safeParse({
        ...base,
        type: 'hello',
        payload: { token: 'token-peserta-panjang' },
      }).success,
    ).toBe(false)
    expect(
      ClientWsMessageSchema.safeParse({
        ...base,
        type: 'hello',
        payload: { participantToken: 'token-peserta-panjang', extra: true },
      }).success,
    ).toBe(false)
  })
})
