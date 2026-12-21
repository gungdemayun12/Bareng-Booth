import type { LayoutId } from '@barengbooth/shared'
import { FramePreview } from '@/components/editor/FramePreview'

interface CollageItem {
  templateId: string
  layoutId: LayoutId
  /** Posisi dan lebar dalam persen terhadap kotak kolase. */
  left: number
  top: number
  width: number
  rotate: number
  z: number
  hideOnMobile?: boolean
}

const COLLAGE_ITEMS: CollageItem[] = [
  {
    templateId: 'natal-hangat',
    layoutId: 'strip-1x3',
    left: 3,
    top: 12,
    width: 19,
    rotate: -7,
    z: 3,
  },
  { templateId: 'pink-plaid', layoutId: 'grid-3x2', left: 14, top: 2, width: 24, rotate: 3, z: 4 },
  { templateId: 'awan-biru', layoutId: 'grid-2x2', left: 0, top: 64, width: 22, rotate: -4, z: 2 },
  { templateId: 'story-pop', layoutId: 'duo-2x1', left: 17, top: 73, width: 34, rotate: -5, z: 5 },
  {
    templateId: 'korea-4cut',
    layoutId: 'strip-1x4',
    left: 32,
    top: -2,
    width: 15,
    rotate: 4,
    z: 2,
  },
  {
    templateId: 'vintage-35mm',
    layoutId: 'strip-1x4',
    left: 51,
    top: 4,
    width: 15,
    rotate: -3,
    z: 3,
  },
  { templateId: 'komik', layoutId: 'strip-1x3', left: 40, top: 27, width: 17, rotate: 5, z: 4 },
  {
    templateId: 'y2k-bintang',
    layoutId: 'single-4x5',
    left: 58,
    top: 38,
    width: 17,
    rotate: -6,
    z: 5,
    hideOnMobile: true,
  },
  {
    templateId: 'neon-gelap',
    layoutId: 'strip-1x3',
    left: 68,
    top: 2,
    width: 18,
    rotate: 6,
    z: 3,
    hideOnMobile: true,
  },
  {
    templateId: 'retro-oranye',
    layoutId: 'strip-1x4',
    left: 86,
    top: 8,
    width: 14,
    rotate: 9,
    z: 4,
  },
  {
    templateId: 'coral-pop',
    layoutId: 'grid-2x2',
    left: 80,
    top: 64,
    width: 22,
    rotate: 5,
    z: 3,
    hideOnMobile: true,
  },
  {
    templateId: 'taman-bunga',
    layoutId: 'trio-3x1',
    left: 55,
    top: 72,
    width: 18,
    rotate: -4,
    z: 2,
    hideOnMobile: true,
  },
]

/** Kolase contoh frame di hero: semua kartu digambar mesin editor yang sama dengan hasil ekspor. */
export function HeroCollage() {
  const visibleCount = COLLAGE_ITEMS.length
  return (
    <div
      role="img"
      aria-label={`Kolase ${visibleCount} contoh frame BarengBooth dalam berbagai layout, berisi foto contoh pasangan`}
      className="relative mx-auto aspect-[4/3] w-full max-w-[640px]"
    >
      {COLLAGE_ITEMS.map((item) => (
        <div
          key={`${item.templateId}-${item.layoutId}`}
          aria-hidden="true"
          className={`absolute rounded-[10px] border border-ink/10 bg-white p-1.5 shadow-[0_16px_32px_-16px_rgba(31,27,45,0.5)] ${
            item.hideOnMobile ? 'hidden sm:block' : ''
          }`}
          style={{
            left: `${item.left}%`,
            top: `${item.top}%`,
            width: `${item.width}%`,
            zIndex: item.z,
            transform: `rotate(${item.rotate}deg)`,
          }}
        >
          <span className="block overflow-hidden rounded-[6px]">
            <FramePreview templateId={item.templateId} layoutId={item.layoutId} maxEdge={420} />
          </span>
        </div>
      ))}
    </div>
  )
}
