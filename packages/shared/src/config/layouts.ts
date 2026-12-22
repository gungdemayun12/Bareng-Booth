/**
 * Definisi layout grid foto (kanvas referensi 1x).
 * Semua koordinat dalam px kanvas referensi; ekspor 2x = skala linear 2.
 */
export const LAYOUT_IDS = [
  'single-1x1',
  'single-4x5',
  'single-3x4',
  'single-9x16',
  'single-16x9',
  'polaroid-4x5',
  'strip-1x2',
  'strip-1x3',
  'strip-1x3-wide',
  'strip-1x4',
  'strip-1x4-wide',
  'strip-1x5',
  'strip-1x6',
  'duo-2x1',
  'duo-stack-4x5',
  'trio-3x1',
  'quad-4x1',
  'grid-2x2',
  'grid-2x2-tall',
  'grid-2x3',
  'grid-2x4',
  'grid-3x2',
  'grid-3x3',
  'grid-4x2',
] as const

export type LayoutId = (typeof LAYOUT_IDS)[number]

export interface LayoutDef {
  readonly id: LayoutId
  readonly name: string
  readonly description: string
  readonly cols: number
  readonly rows: number
  readonly cells: number
  readonly canvasWidth: number
  readonly canvasHeight: number
  readonly aspectRatio: string
  /** Apakah layout mendukung komposisi split (panel per peserta) di room. */
  readonly defaultSplit: boolean
}

export const LAYOUTS: readonly LayoutDef[] = [
  {
    id: 'single-1x1',
    name: 'Single',
    description: 'Satu foto persegi, cocok untuk foto profil atau Polaroid.',
    cols: 1,
    rows: 1,
    cells: 1,
    canvasWidth: 1200,
    canvasHeight: 1200,
    aspectRatio: '1:1',
    defaultSplit: true,
  },
  {
    id: 'single-4x5',
    name: 'Potret',
    description: 'Satu foto potret 4:5, pas untuk feed dan foto profil.',
    cols: 1,
    rows: 1,
    cells: 1,
    canvasWidth: 1080,
    canvasHeight: 1350,
    aspectRatio: '4:5',
    defaultSplit: true,
  },
  {
    id: 'single-3x4',
    name: 'Paspor',
    description: 'Satu foto tegak 3:4, pas untuk cetak paspor dan bingkai meja.',
    cols: 1,
    rows: 1,
    cells: 1,
    canvasWidth: 1080,
    canvasHeight: 1440,
    aspectRatio: '3:4',
    defaultSplit: true,
  },
  {
    id: 'single-9x16',
    name: 'Story',
    description: 'Satu foto tegak 9:16, pas untuk story dan layar penuh.',
    cols: 1,
    rows: 1,
    cells: 1,
    canvasWidth: 1080,
    canvasHeight: 1920,
    aspectRatio: '9:16',
    defaultSplit: true,
  },
  {
    id: 'single-16x9',
    name: 'Lanskap',
    description: 'Satu foto melebar 16:9, pas untuk sampul dan layar TV.',
    cols: 1,
    rows: 1,
    cells: 1,
    canvasWidth: 1920,
    canvasHeight: 1080,
    aspectRatio: '16:9',
    defaultSplit: true,
  },
  {
    id: 'polaroid-4x5',
    name: 'Polaroid Studio',
    description: 'Satu foto rasio 4:5 dengan kanvas lebar untuk bingkai Polaroid.',
    cols: 1,
    rows: 1,
    cells: 1,
    canvasWidth: 1200,
    canvasHeight: 1500,
    aspectRatio: '4:5',
    defaultSplit: true,
  },
  {
    id: 'strip-1x2',
    name: 'Strip Mini',
    description: 'Dua foto vertikal, strip pendek ala bilik foto.',
    cols: 1,
    rows: 2,
    cells: 2,
    canvasWidth: 600,
    canvasHeight: 1200,
    aspectRatio: '1:2',
    defaultSplit: true,
  },
  {
    id: 'strip-1x3',
    name: 'Strip Klasik',
    description: 'Tiga foto vertikal ala bilik photobooth.',
    cols: 1,
    rows: 3,
    cells: 3,
    canvasWidth: 600,
    canvasHeight: 1800,
    aspectRatio: '1:3',
    defaultSplit: true,
  },
  {
    id: 'strip-1x3-wide',
    name: 'Strip 3 Lebar',
    description: 'Tiga foto vertikal lebih lebar (800×1800) ala studio Korea.',
    cols: 1,
    rows: 3,
    cells: 3,
    canvasWidth: 800,
    canvasHeight: 1800,
    aspectRatio: '4:9',
    defaultSplit: true,
  },
  {
    id: 'strip-1x4',
    name: 'Strip Panjang',
    description: 'Empat foto vertikal, banyak ruang untuk cerita.',
    cols: 1,
    rows: 4,
    cells: 4,
    canvasWidth: 600,
    canvasHeight: 2400,
    aspectRatio: '1:4',
    defaultSplit: true,
  },
  {
    id: 'strip-1x4-wide',
    name: 'Strip Lebar',
    description: 'Empat foto vertikal lebih lebar (800×2400) ala bilik foto Korea.',
    cols: 1,
    rows: 4,
    cells: 4,
    canvasWidth: 800,
    canvasHeight: 2400,
    aspectRatio: '1:3',
    defaultSplit: true,
  },
  {
    id: 'strip-1x5',
    name: 'Strip Kilat',
    description: 'Lima foto vertikal, ala strip kilat dari bilik foto klasik.',
    cols: 1,
    rows: 5,
    cells: 5,
    canvasWidth: 600,
    canvasHeight: 3000,
    aspectRatio: '1:5',
    defaultSplit: true,
  },
  {
    id: 'strip-1x6',
    name: 'Strip Pesta',
    description: 'Enam foto vertikal dalam satu strip panjang untuk cerita lengkap.',
    cols: 1,
    rows: 6,
    cells: 6,
    canvasWidth: 600,
    canvasHeight: 3600,
    aspectRatio: '1:6',
    defaultSplit: true,
  },
  {
    id: 'duo-2x1',
    name: 'Duo',
    description: 'Dua foto berdampingan dalam satu baris.',
    cols: 2,
    rows: 1,
    cells: 2,
    canvasWidth: 1800,
    canvasHeight: 900,
    aspectRatio: '2:1',
    defaultSplit: true,
  },
  {
    id: 'duo-stack-4x5',
    name: 'Duo Feed',
    description: 'Dua foto bertumpuk vertikal dalam rasio 4:5 untuk feed.',
    cols: 1,
    rows: 2,
    cells: 2,
    canvasWidth: 1080,
    canvasHeight: 1350,
    aspectRatio: '4:5',
    defaultSplit: true,
  },
  {
    id: 'trio-3x1',
    name: 'Trio',
    description: 'Tiga foto berdampingan dalam satu baris lebar.',
    cols: 3,
    rows: 1,
    cells: 3,
    canvasWidth: 2100,
    canvasHeight: 700,
    aspectRatio: '3:1',
    defaultSplit: true,
  },
  {
    id: 'quad-4x1',
    name: 'Kuartet',
    description: 'Empat foto berdampingan, ala banner panjang di bilik foto.',
    cols: 4,
    rows: 1,
    cells: 4,
    canvasWidth: 2400,
    canvasHeight: 600,
    aspectRatio: '4:1',
    defaultSplit: true,
  },
  {
    id: 'grid-2x2',
    name: 'Grid 4',
    description: 'Empat foto dalam grid dua kali dua.',
    cols: 2,
    rows: 2,
    cells: 4,
    canvasWidth: 1200,
    canvasHeight: 1200,
    aspectRatio: '1:1',
    defaultSplit: true,
  },
  {
    id: 'grid-2x2-tall',
    name: 'Grid 4 Potret',
    description: 'Empat foto dalam grid dua kali dua berasio tegak 3:4.',
    cols: 2,
    rows: 2,
    cells: 4,
    canvasWidth: 1200,
    canvasHeight: 1600,
    aspectRatio: '3:4',
    defaultSplit: true,
  },
  {
    id: 'grid-2x3',
    name: 'Grid 6',
    description: 'Enam foto dalam grid dua kolom tiga baris.',
    cols: 2,
    rows: 3,
    cells: 6,
    canvasWidth: 1200,
    canvasHeight: 1800,
    aspectRatio: '2:3',
    defaultSplit: true,
  },
  {
    id: 'grid-2x4',
    name: 'Grid 8',
    description: 'Delapan foto dalam grid dua kolom empat baris.',
    cols: 2,
    rows: 4,
    cells: 8,
    canvasWidth: 1200,
    canvasHeight: 2400,
    aspectRatio: '1:2',
    defaultSplit: true,
  },
  {
    id: 'grid-3x2',
    name: 'Grid Lanskap',
    description: 'Enam foto dalam grid tiga kolom dua baris yang melebar.',
    cols: 3,
    rows: 2,
    cells: 6,
    canvasWidth: 1800,
    canvasHeight: 1200,
    aspectRatio: '3:2',
    defaultSplit: true,
  },
  {
    id: 'grid-3x3',
    name: 'Grid 9',
    description: 'Sembilan foto dalam grid tiga kali tiga, pas untuk kolase rame.',
    cols: 3,
    rows: 3,
    cells: 9,
    canvasWidth: 1500,
    canvasHeight: 1500,
    aspectRatio: '1:1',
    defaultSplit: true,
  },
  {
    id: 'grid-4x2',
    name: 'Grid 8 Lebar',
    description: 'Delapan foto dalam grid empat kolom dua baris yang melebar.',
    cols: 4,
    rows: 2,
    cells: 8,
    canvasWidth: 2400,
    canvasHeight: 1200,
    aspectRatio: '2:1',
    defaultSplit: true,
  },
]

const LAYOUT_MAP = Object.fromEntries(LAYOUTS.map((layout) => [layout.id, layout])) as Record<
  LayoutId,
  LayoutDef
>

export function getLayoutById(id: LayoutId): LayoutDef {
  return LAYOUT_MAP[id]
}

export function isLayoutId(value: string): value is LayoutId {
  return (LAYOUT_IDS as readonly string[]).includes(value)
}

export interface CellRect {
  readonly index: number
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

export interface LayoutGeometry {
  readonly layout: LayoutDef
  readonly padding: number
  readonly gap: number
  readonly contentX: number
  readonly contentY: number
  readonly contentWidth: number
  readonly contentHeight: number
  readonly cells: readonly CellRect[]
}

export interface LayoutGeometryOptions {
  padding?: number
  gap?: number
}

/** Hitung posisi & ukuran tiap sel foto di kanvas referensi. */
export function getLayoutGeometry(
  layoutId: LayoutId,
  options: LayoutGeometryOptions = {},
): LayoutGeometry {
  const layout = getLayoutById(layoutId)
  const padding = options.padding ?? (layout.canvasWidth <= 600 ? 24 : 36)
  const gap = options.gap ?? 12
  const contentWidth = layout.canvasWidth - padding * 2
  const contentHeight = layout.canvasHeight - padding * 2
  const cellWidth = (contentWidth - gap * (layout.cols - 1)) / layout.cols
  const cellHeight = (contentHeight - gap * (layout.rows - 1)) / layout.rows

  const cells: CellRect[] = []
  for (let row = 0; row < layout.rows; row += 1) {
    for (let col = 0; col < layout.cols; col += 1) {
      cells.push({
        index: row * layout.cols + col,
        x: padding + col * (cellWidth + gap),
        y: padding + row * (cellHeight + gap),
        width: cellWidth,
        height: cellHeight,
      })
    }
  }

  return {
    layout,
    padding,
    gap,
    contentX: padding,
    contentY: padding,
    contentWidth,
    contentHeight,
    cells,
  }
}
