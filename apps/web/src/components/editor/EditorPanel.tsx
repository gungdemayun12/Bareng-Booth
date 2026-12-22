import { useId, useRef, useState, type ReactNode } from 'react'
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  FlipHorizontal2,
  FlipVertical2,
  ImageOff,
  ImagePlus,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { StickerThumb } from './StickerThumb'
import { FramePreview } from './FramePreview'
import {
  BACKGROUNDS,
  BORDERS,
  FILTER_LIST,
  STICKERS_LIST,
  TEMPLATE_CATEGORIES,
  TEMPLATES,
  filterCss,
  getTemplate,
  isTemplateCompatible,
  type BackgroundCategory,
  type BackgroundDef,
  type BorderDef,
  type TemplateCategory,
  type TemplateSpec,
  type TextEffect,
} from '@/lib/editor/catalog'
import { EDITOR_STEPS, type EditorActions, type EditorTab } from '@/lib/editor/editorSteps'
import { getCrop } from '@/lib/editor/render'
import {
  BACKDROP_LIST,
  getBackdrop,
  preloadBackdropRuntime,
  type BackdropState,
} from '@/lib/editor/photoBackdrop'
import {
  clamp,
  type EditorColorToken,
  type EditorDoc,
  type EditorDynamicText,
  type EditorFont,
  type EditorSelection,
} from '@/lib/editor/types'
import { LAYOUTS, getLayoutById, type LayoutId } from '@barengbooth/shared'

interface EditorPanelProps {
  layoutId: LayoutId
  doc: EditorDoc
  step: EditorTab
  selection: EditorSelection | null
  photos: (string | null)[]
  cropIndex: number
  onCropIndexChange: (index: number) => void
  onSelect: (selection: EditorSelection | null) => void
  recentTemplates: string[]
  backdropState: BackdropState
  actions: EditorActions
  onPrev: () => void
  onNext: () => void
  nextLabel: string
  nextIcon?: ReactNode
  isFirst: boolean
}

const INPUT_CLASS =
  'h-11 w-full rounded-sm border border-ed-line-strong bg-ed-input px-2.5 text-sm text-ed-text placeholder:text-ed-placeholder focus:border-ed-focus'
const SELECT_CLASS =
  'h-11 w-full rounded-sm border border-ed-line-strong bg-ed-input px-2 text-sm text-ed-text focus:border-ed-focus'
const CARD_CLASS = 'rounded-md border p-3 transition-colors'
const CARD_ACTIVE = 'border-ed-accent-line bg-ed-hover'
const CARD_IDLE = 'border-ed-line-strong bg-ed-fill hover:border-ed-text hover:bg-ed-hover'
const CHIP_ACTIVE = 'border-ed-accent-line bg-[#ff6b5e] text-ed-on-accent'
const CHIP_IDLE =
  'border-ed-line-strong text-ed-muted-2 hover:border-ed-text hover:bg-ed-hover hover:text-ed-text'
const TOOL_BTN =
  'inline-flex h-11 items-center justify-center gap-1.5 rounded-md border border-ed-line-strong px-3.5 text-[13px] font-semibold text-ed-text transition-colors hover:bg-ed-hover disabled:cursor-not-allowed disabled:opacity-40'
const DANGER_BTN =
  'inline-flex h-11 items-center justify-center gap-1.5 rounded-md border border-ed-danger px-3.5 text-[13px] font-semibold text-ed-danger-text transition-colors hover:bg-ed-danger/15 disabled:cursor-not-allowed disabled:opacity-40'

const COLOR_OPTIONS: Array<{ value: EditorColorToken; label: string }> = [
  { value: 'ink', label: 'Tinta' },
  { value: 'paper', label: 'Kertas' },
  { value: 'accent', label: 'Warna aksen' },
  { value: 'muted', label: 'Abu' },
  { value: 'sun', label: 'Mentari' },
  { value: 'white', label: 'Putih' },
  { value: 'coral', label: 'Coral' },
  { value: 'coral-deep', label: 'Coral tua' },
  { value: 'pink', label: 'Pink' },
  { value: 'lavender', label: 'Lavender' },
  { value: 'mint', label: 'Mint' },
  { value: 'sky', label: 'Langit' },
  { value: 'cream', label: 'Krem' },
  { value: 'brown', label: 'Cokelat' },
]

const FONT_OPTIONS: Array<{ value: EditorFont; label: string }> = [
  { value: 'display', label: 'Display' },
  { value: 'sans', label: 'Sans' },
  { value: 'script', label: 'Skrip' },
  { value: 'retro', label: 'Retro' },
]

const EFFECT_OPTIONS: Array<{ value: TextEffect; label: string }> = [
  { value: 'none', label: 'Polos' },
  { value: 'outline', label: 'Garis luar' },
  { value: 'shadow', label: 'Bayangan' },
  { value: 'highlight', label: 'Stabilo' },
  { value: 'sticker', label: 'Tempelan' },
]

const ACCENT_LABELS: Record<string, string> = {
  '#ff6b5e': 'Coral',
  '#ffc857': 'Mentari',
  '#57c7a3': 'Mint',
  '#5ba8ff': 'Langit',
  '#ff9ec4': 'Pink',
  '#b9a5ff': 'Lavender',
  '#1f1b2d': 'Tinta',
}

const FRAME_TABS: Array<{ id: 'foryou' | 'new' | 'recent' | 'all'; label: string }> = [
  { id: 'foryou', label: 'Untuk Anda' },
  { id: 'new', label: 'Baru' },
  { id: 'recent', label: 'Sering dipakai' },
  { id: 'all', label: 'Semua' },
]

const BG_CATS: Array<{ id: BackgroundCategory | 'all'; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'netral', label: 'Netral' },
  { id: 'hangat', label: 'Hangat' },
  { id: 'sejuk', label: 'Sejuk' },
  { id: 'ceria', label: 'Ceria' },
  { id: 'gelap', label: 'Gelap' },
]

const STICKER_CATS: Array<{ id: 'all' | 'bentuk' | 'wajah' | 'tulisan'; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'bentuk', label: 'Bentuk' },
  { id: 'wajah', label: 'Wajah' },
  { id: 'tulisan', label: 'Tulisan' },
]

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex h-11 shrink-0 items-center justify-center rounded-full border px-3.5 text-[12px] font-semibold transition-colors ${active ? CHIP_ACTIVE : CHIP_IDLE}`}
    >
      {children}
    </button>
  )
}

function SliderField({
  label,
  value,
  display,
  min,
  max,
  step,
  onChange,
}: {
  label: string
  value: number
  display: string
  min: number
  max: number
  step: number
  onChange: (value: number) => void
}) {
  const id = useId()
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-medium text-ed-text">
          {label}
        </label>
        <span className="text-xs tabular-nums text-ed-muted">{display}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-1 h-11 w-full accent-[#ff6b5e]"
      />
    </div>
  )
}

function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-[13px] font-semibold text-ed-text">{children}</h3>
      {aside}
    </div>
  )
}

function BackdropTile({
  preset,
  active,
  onPick,
}: {
  preset: (typeof BACKDROP_LIST)[number]
  active: boolean
  onPick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={`Latar pas foto ${preset.name}`}
      title={preset.name}
      onPointerEnter={preloadBackdropRuntime}
      onClick={onPick}
      className={`rounded-md border-2 p-1 text-left transition-colors ${active ? CARD_ACTIVE : CARD_IDLE}`}
    >
      <span
        className="relative block h-14 w-full overflow-hidden rounded-sm border border-ed-line"
        style={{ background: preset.swatch }}
      >
        <svg
          viewBox="0 0 60 40"
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 mx-auto h-[86%] w-auto"
        >
          <circle cx="30" cy="15" r="8" fill="rgba(20,17,29,0.42)" />
          <path d="M8 40 C8 29 18 25 30 25 C42 25 52 29 52 40 Z" fill="rgba(20,17,29,0.42)" />
        </svg>
        {active ? (
          <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#ff6b5e] text-ed-on-accent">
            <Check size={12} strokeWidth={2} aria-hidden="true" />
          </span>
        ) : null}
      </span>
      <span className="mt-1 block truncate text-[11px] font-medium text-ed-text">
        {preset.name}
      </span>
    </button>
  )
}

function FrameTile({
  template,
  layoutId,
  active,
  onPick,
}: {
  template: TemplateSpec | null
  layoutId: LayoutId
  active: boolean
  onPick: () => void
}) {
  const name = template?.name ?? 'Tanpa frame'
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={template ? `Pakai frame ${name}` : 'Pakai tanpa frame'}
      title={template?.description ?? 'Hanya latar polos dengan foto rapi di dalam slot'}
      onClick={onPick}
      className={`flex flex-col rounded-md border-2 p-1.5 text-left transition-colors ${active ? CARD_ACTIVE : CARD_IDLE}`}
    >
      <span className="relative flex h-28 items-center justify-center overflow-hidden rounded-sm bg-ed-stage p-1">
        <FramePreview templateId={template?.id ?? null} layoutId={layoutId} maxEdge={260} />
        {template?.isNew ? (
          <span className="absolute left-1.5 top-1.5 rounded-full bg-[#ffc857] px-2 py-0.5 text-[10px] font-semibold text-ed-on-accent">
            Baru
          </span>
        ) : null}
        {template?.popular ? (
          <span className="absolute bottom-1.5 left-1.5 rounded-full bg-[#1f1b2d]/90 px-2 py-0.5 text-[10px] font-medium text-[#ffc857]">
            Favorit
          </span>
        ) : null}
        {active ? (
          <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#ff6b5e] text-ed-on-accent">
            <Check size={14} strokeWidth={2} aria-hidden="true" />
          </span>
        ) : null}
      </span>
      <span className="mt-1.5 truncate px-0.5 text-[12px] font-semibold text-ed-text">{name}</span>
    </button>
  )
}

function BorderSwatch({ border }: { border: BorderDef | null }) {
  if (!border) {
    return (
      <div className="relative h-14 w-full overflow-hidden rounded-sm border border-dashed border-[#c9bca9] bg-[#f3e8da]" />
    )
  }
  switch (border.id) {
    case 'ink-frame':
      return (
        <div className="relative h-14 w-full overflow-hidden rounded-sm bg-[#fff8f0]">
          <span className="absolute inset-1.5 rounded-[4px] border-[3px] border-[#1f1b2d]" />
        </div>
      )
    case 'double-line':
      return (
        <div className="relative h-14 w-full overflow-hidden rounded-sm bg-[#fff8f0]">
          <span className="absolute inset-1.5 rounded-[4px] border border-[#1f1b2d]" />
          <span className="absolute inset-3 rounded-[3px] border border-[#ff6b5e]" />
        </div>
      )
    case 'stitch':
      return (
        <div className="relative h-14 w-full overflow-hidden rounded-sm bg-[#fff8f0]">
          <span className="absolute inset-2 rounded-[4px] border border-dashed border-[#1f1b2d]" />
        </div>
      )
    case 'film':
      return (
        <div className="relative h-14 w-full overflow-hidden rounded-sm bg-[#1f1b2d]">
          <span className="absolute inset-x-0 top-0 h-3 bg-[repeating-linear-gradient(90deg,#fff8f0_0_4px,transparent_4px_9px)] bg-[length:100%_6px] bg-top bg-no-repeat" />
          <span className="absolute inset-x-0 bottom-0 h-3 bg-[repeating-linear-gradient(90deg,#fff8f0_0_4px,transparent_4px_9px)] bg-[length:100%_6px] bg-bottom bg-no-repeat" />
        </div>
      )
    case 'tape':
      return (
        <div className="relative h-14 w-full overflow-hidden rounded-sm bg-[#fff8f0]">
          <span className="absolute -left-2 top-1 h-3 w-9 rotate-[-35deg] bg-[#ff6b5e]/80" />
          <span className="absolute -right-2 top-1 h-3 w-9 rotate-[35deg] bg-[#ff6b5e]/80" />
          <span className="absolute -left-2 bottom-1 h-3 w-9 rotate-[35deg] bg-[#ff6b5e]/80" />
          <span className="absolute -right-2 bottom-1 h-3 w-9 rotate-[-35deg] bg-[#ff6b5e]/80" />
        </div>
      )
    case 'confetti':
      return (
        <div className="relative h-14 w-full overflow-hidden rounded-sm bg-[#fff8f0]">
          <span className="absolute left-2 top-2 h-1.5 w-3 rotate-12 rounded-sm bg-[#ff6b5e]" />
          <span className="absolute left-1/3 top-1 h-2 w-2 rounded-full bg-[#ffc857]" />
          <span className="absolute right-4 top-2 h-1.5 w-3 -rotate-12 rounded-sm bg-[#57c7a3]" />
          <span className="absolute bottom-2 left-3 h-2 w-2 rotate-45 bg-[#5ba8ff]" />
          <span className="absolute bottom-1 left-1/2 h-1.5 w-3 rotate-6 rounded-sm bg-[#ff6b5e]" />
          <span className="absolute bottom-2 right-3 h-2 w-2 rounded-full bg-[#ffc857]" />
        </div>
      )
    case 'lace':
      return (
        <div className="relative h-14 w-full overflow-hidden rounded-sm bg-[#f3e8da]">
          <span
            className="absolute inset-x-0 top-0 h-4 bg-[#fff8f0]"
            style={{
              maskImage:
                'radial-gradient(circle at 50% 0, transparent 55%, black 57%) 0 0/12px 16px repeat-x',
              WebkitMaskImage:
                'radial-gradient(circle at 50% 0, transparent 55%, black 57%) 0 0/12px 16px repeat-x',
            }}
          />
          <span
            className="absolute inset-x-0 bottom-0 h-4 rotate-180 bg-[#fff8f0]"
            style={{
              maskImage:
                'radial-gradient(circle at 50% 0, transparent 55%, black 57%) 0 0/12px 16px repeat-x',
              WebkitMaskImage:
                'radial-gradient(circle at 50% 0, transparent 55%, black 57%) 0 0/12px 16px repeat-x',
            }}
          />
        </div>
      )
    case 'hearts':
      return (
        <div
          className="h-14 w-full overflow-hidden rounded-sm border border-[#ffe4df]"
          style={{
            backgroundColor: '#ffe4df',
            backgroundImage:
              'radial-gradient(circle at 4px 4px, #ff6b5e 3px, transparent 3.5px), radial-gradient(circle at 12px 12px, #ff9ec4 2.5px, transparent 3px)',
            backgroundSize: '16px 16px',
          }}
        />
      )
    case 'polaroid':
      return (
        <div className="flex h-14 w-full items-center justify-center overflow-hidden rounded-sm bg-[#cfc3d6]">
          <span className="block h-12 w-[68%] rounded-[2px] bg-[#fffdf8] p-1.5 pb-4 shadow-sm">
            <span className="block h-full w-full rounded-[1px] bg-[linear-gradient(135deg,#ffd6a5,#ff9a8b_55%,#f76c7f)]" />
          </span>
        </div>
      )
    case 'checkers':
      return (
        <div className="relative h-14 w-full overflow-hidden rounded-sm bg-[#fff8f0]">
          <span
            className="absolute inset-x-0 top-0 h-3"
            style={{
              backgroundImage: 'repeating-conic-gradient(#1f1b2d 0 25%, #fff8f0 0 50%)',
              backgroundSize: '12px 12px',
            }}
          />
          <span
            className="absolute inset-x-0 bottom-0 h-3"
            style={{
              backgroundImage: 'repeating-conic-gradient(#1f1b2d 0 25%, #fff8f0 0 50%)',
              backgroundSize: '12px 12px',
            }}
          />
        </div>
      )
    case 'stars':
      return (
        <div
          className="h-14 w-full overflow-hidden rounded-sm border border-[#ffc857]/50"
          style={{
            backgroundColor: '#fff8f0',
            backgroundImage:
              'radial-gradient(circle at 4px 4px, #ffc857 2.8px, transparent 3.2px), radial-gradient(circle at 12px 12px, #ff6b5e 2px, transparent 2.4px)',
            backgroundSize: '16px 16px',
          }}
        />
      )
    case 'rays':
      return (
        <div
          className="h-14 w-full overflow-hidden rounded-sm"
          style={{
            backgroundColor: '#fff8f0',
            backgroundImage:
              'repeating-linear-gradient(135deg, #ffc857 0 6px, transparent 6px 14px), repeating-linear-gradient(135deg, #ff6b5e 0 6px, transparent 6px 14px)',
            backgroundSize: '100% 8px, 100% 8px',
            backgroundPosition: '0 0, 0 100%',
            backgroundRepeat: 'no-repeat',
          }}
        />
      )
    case 'snow':
      return (
        <div
          className="h-14 w-full overflow-hidden rounded-sm border border-[#bcdcff]"
          style={{
            backgroundColor: '#eaf4ff',
            backgroundImage:
              'radial-gradient(circle at 6px 6px, #ffffff 2.6px, transparent 3px), radial-gradient(circle at 18px 20px, #5ba8ff 2.2px, transparent 2.6px), radial-gradient(circle at 28px 9px, #b9a5ff 2.4px, transparent 2.8px)',
            backgroundSize: '36px 28px',
          }}
        />
      )
    case 'lights':
      return (
        <div
          className="h-14 w-full overflow-hidden rounded-sm"
          style={{
            backgroundColor: '#1f1b2d',
            backgroundImage:
              'radial-gradient(circle at 8px 6px, #ff6b5e 3px, transparent 3.4px), radial-gradient(circle at 24px 6px, #ffc857 3px, transparent 3.4px), radial-gradient(circle at 40px 6px, #57c7a3 3px, transparent 3.4px), radial-gradient(circle at 56px 6px, #5ba8ff 3px, transparent 3.4px)',
            backgroundSize: '32px 20px',
            backgroundRepeat: 'repeat-x',
            backgroundPosition: '0 0',
          }}
        />
      )
    case 'candy':
      return (
        <div className="relative h-14 w-full overflow-hidden rounded-sm bg-[#fff8f0]">
          <span
            className="absolute inset-x-0 top-0 h-3"
            style={{
              backgroundImage: 'repeating-linear-gradient(45deg,#ff6b5e 0 5px,#fff8f0 5px 10px)',
            }}
          />
          <span
            className="absolute inset-x-0 bottom-0 h-3"
            style={{
              backgroundImage: 'repeating-linear-gradient(45deg,#ff6b5e 0 5px,#fff8f0 5px 10px)',
            }}
          />
        </div>
      )
    case 'ornaments':
      return (
        <div className="relative h-14 w-full overflow-hidden rounded-sm bg-[#173a2c]">
          {[
            ['left-5', '#ff6b5e'],
            ['left-12', '#ffc857'],
            ['left-20', '#57c7a3'],
            ['left-28', '#5ba8ff'],
          ].map(([left, color]) => (
            <span key={left}>
              <span
                className={`absolute ${left} top-0 h-3 w-px bg-[#ffc857]/60`}
                aria-hidden="true"
              />
              <span
                className={`absolute ${left} top-2.5 h-3 w-3 -translate-x-1/2 rounded-full`}
                style={{ backgroundColor: color }}
                aria-hidden="true"
              />
            </span>
          ))}
        </div>
      )
    case 'fireworks':
      return (
        <div
          className="h-14 w-full overflow-hidden rounded-sm"
          style={{
            backgroundColor: '#141027',
            backgroundImage:
              'radial-gradient(circle at 14px 12px, #ffc857 1.8px, transparent 2.2px), radial-gradient(circle at 22px 20px, #ff6b5e 1.6px, transparent 2px), radial-gradient(circle at 6px 20px, #57c7a3 1.6px, transparent 2px), radial-gradient(circle at 22px 4px, #5ba8ff 1.6px, transparent 2px)',
            backgroundSize: '100% 100%',
            backgroundRepeat: 'no-repeat',
          }}
        />
      )
    default:
      return <div className="h-14 w-full rounded-sm border border-[#e8dccd] bg-[#fff8f0]" />
  }
}

export function EditorPanel({
  layoutId,
  doc,
  step,
  selection,
  photos,
  cropIndex,
  onCropIndexChange,
  onSelect,
  recentTemplates,
  backdropState,
  actions,
  onPrev,
  onNext,
  nextLabel,
  nextIcon,
  isFirst,
}: EditorPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const stickerInputRef = useRef<HTMLInputElement | null>(null)
  const [frameTab, setFrameTab] = useState<'foryou' | 'new' | 'recent' | 'all'>('foryou')
  const [frameCat, setFrameCat] = useState<TemplateCategory | 'all'>('all')
  const [frameQuery, setFrameQuery] = useState('')
  const [bgCat, setBgCat] = useState<BackgroundCategory | 'all'>('all')
  const [stickerCat, setStickerCat] = useState<'all' | 'bentuk' | 'wajah' | 'tulisan'>('all')

  const stepIndex = Math.max(
    0,
    EDITOR_STEPS.findIndex((item) => item.id === step),
  )
  const meta = EDITOR_STEPS[stepIndex] ?? EDITOR_STEPS[0]

  const template = getTemplate(doc.templateId)
  const activeTemplate = template && isTemplateCompatible(template, layoutId) ? template : null
  const customBgOn =
    doc.backgroundMode === 'custom' ||
    (doc.backgroundMode === undefined && Boolean(doc.customBackground))
  const activeBackdrop = getBackdrop(doc.backdropId)
  const firstPhoto = photos.find((photo): photo is string => Boolean(photo)) ?? null
  const filterSample = firstPhoto ?? '/preview/duo-b-1.jpg'
  const selectedSticker =
    selection?.type === 'sticker'
      ? (doc.stickers.find((item) => item.id === selection.id) ?? null)
      : null
  const selectedText =
    selection?.type === 'text'
      ? (doc.textItems.find((item) => item.id === selection.id) ?? null)
      : null
  const crop = getCrop(doc, cropIndex)
  const adjustDirty =
    doc.filterAdjust.brightness !== 0 ||
    doc.filterAdjust.contrast !== 0 ||
    doc.filterAdjust.saturation !== 0 ||
    (doc.filterAdjust.temperature ?? 0) !== 0 ||
    (doc.filterAdjust.vignette ?? 0) !== 0
  const cropDirty =
    crop.zoom !== 1 ||
    crop.offsetX !== 0 ||
    crop.offsetY !== 0 ||
    Boolean(crop.flipX) ||
    Boolean(crop.flipY)
  const layoutDef = getLayoutById(layoutId)
  const filledPhotos = photos.filter(Boolean).length
  const extraCells = layoutDef.cells - filledPhotos

  const compatible = TEMPLATES.filter((item) => isTemplateCompatible(item, layoutId))
  const featured = compatible.filter((item) => item.popular)
  const fresh = compatible.filter((item) => item.isNew)
  const recent = recentTemplates
    .map((id) => compatible.find((item) => item.id === id))
    .filter((item): item is TemplateSpec => Boolean(item))
  const normalizedQuery = frameQuery.trim().toLowerCase()
  const searching = normalizedQuery.length > 0
  const searchResults = searching
    ? compatible.filter((item) => {
        const categoryLabel =
          TEMPLATE_CATEGORIES.find((cat) => cat.id === item.category)?.label ?? ''
        return `${item.name} ${item.description} ${categoryLabel}`
          .toLowerCase()
          .includes(normalizedQuery)
      })
    : []
  const visibleTemplates = searching
    ? searchResults
    : frameTab === 'foryou'
      ? featured
      : frameTab === 'new'
        ? fresh
        : frameTab === 'recent'
          ? recent
          : frameCat === 'all'
            ? compatible
            : compatible.filter((item) => item.category === frameCat)
  const showNoFrameTile = !searching && (frameTab === 'foryou' || frameTab === 'all')
  const visibleBackgrounds =
    bgCat === 'all' ? BACKGROUNDS : BACKGROUNDS.filter((item) => item.category === bgCat)
  const visibleStickers =
    stickerCat === 'all'
      ? STICKERS_LIST
      : STICKERS_LIST.filter((item) => item.category === stickerCat)

  return (
    <div className="relative flex flex-col overflow-hidden rounded-lg border border-ed-line bg-ed-panel shadow-[0_18px_40px_-20px_rgba(0,0,0,0.7)] lg:h-full lg:min-h-0">
      <div className="min-h-0 p-4 sm:p-5 lg:flex-1 lg:overflow-y-auto">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ed-highlight">
            Langkah {stepIndex + 1} dari {EDITOR_STEPS.length}
          </p>
          <div className="flex gap-1" aria-hidden="true">
            {EDITOR_STEPS.map((item, index) => (
              <span
                key={item.id}
                className={`h-1.5 w-4 rounded-full ${index <= stepIndex ? 'bg-[#ff6b5e]' : 'bg-ed-hover'}`}
              />
            ))}
          </div>
        </div>
        <h2 className="mt-1 font-display text-xl font-semibold leading-tight text-ed-text sm:mt-1.5 sm:text-2xl">
          {meta?.title}
        </h2>
        <p className="mt-0.5 text-xs leading-relaxed text-ed-muted sm:mt-1 sm:text-[13px]">
          {meta?.hint}
        </p>

        <div className="mt-3 space-y-4 sm:mt-4 sm:space-y-5">
          {step === 'frame' ? (
            <>
              <section>
                <label
                  htmlFor="editor-layout-select"
                  className="mb-1.5 block text-[12px] font-medium text-ed-muted-2"
                >
                  Layout kanvas
                </label>
                <select
                  id="editor-layout-select"
                  value={layoutId}
                  onChange={(event) => actions.setLayout(event.target.value as LayoutId)}
                  className={SELECT_CLASS}
                >
                  {LAYOUTS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({item.cells} foto, {item.aspectRatio})
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-xs leading-relaxed text-ed-muted">
                  {layoutDef.description}
                  {extraCells > 0
                    ? ` ${extraCells} slot belum punya foto dan tampil sebagai bingkai bernomor.`
                    : extraCells < 0
                      ? ` ${Math.abs(extraCells)} foto tidak ikut karena layout ini punya ${layoutDef.cells} slot.`
                      : ''}
                </p>
              </section>

              <div>
                <label
                  htmlFor="editor-frame-search"
                  className="mb-1.5 block text-[12px] font-medium text-ed-muted-2"
                >
                  Cari frame
                </label>
                <div className="relative">
                  <Search
                    size={16}
                    strokeWidth={1.5}
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ed-muted"
                  />
                  <input
                    id="editor-frame-search"
                    type="search"
                    value={frameQuery}
                    onChange={(event) => setFrameQuery(event.target.value)}
                    placeholder="Natal, korea, vintage..."
                    className="h-11 w-full appearance-none rounded-md border border-ed-line-strong bg-ed-input pl-9 pr-11 text-[13px] text-ed-text placeholder:text-ed-placeholder focus:border-ed-focus [&::-webkit-search-cancel-button]:hidden"
                  />
                  {searching ? (
                    <button
                      type="button"
                      aria-label="Hapus pencarian frame"
                      onClick={() => setFrameQuery('')}
                      className="absolute right-1 top-1/2 inline-flex h-11 w-9 -translate-y-1/2 items-center justify-center rounded-md text-ed-muted transition-colors hover:text-ed-text"
                    >
                      <X size={16} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              </div>

              {searching ? (
                <p className="text-[12px] text-ed-muted" role="status" aria-live="polite">
                  {searchResults.length > 0
                    ? `${searchResults.length} frame cocok dengan "${frameQuery.trim()}".`
                    : `Tidak ada frame yang cocok dengan "${frameQuery.trim()}".`}
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Kelompok frame">
                    {FRAME_TABS.map((item) => (
                      <Chip
                        key={item.id}
                        active={frameTab === item.id}
                        onClick={() => {
                          setFrameTab(item.id)
                          setFrameQuery('')
                        }}
                      >
                        {item.label}
                      </Chip>
                    ))}
                  </div>

                  {frameTab === 'all' ? (
                    <div
                      className="flex flex-wrap gap-1.5"
                      role="group"
                      aria-label="Kategori frame"
                    >
                      <Chip
                        active={frameCat === 'all'}
                        onClick={() => {
                          setFrameCat('all')
                          setFrameQuery('')
                        }}
                      >
                        Semua
                      </Chip>
                      {TEMPLATE_CATEGORIES.map((cat) => (
                        <Chip
                          key={cat.id}
                          active={frameCat === cat.id}
                          onClick={() => {
                            setFrameCat(cat.id)
                            setFrameQuery('')
                          }}
                        >
                          {cat.label}
                        </Chip>
                      ))}
                    </div>
                  ) : null}
                </>
              )}

              {frameTab === 'recent' && recent.length === 0 && !searching ? (
                <p className="rounded-md border border-dashed border-ed-line bg-ed-fill px-3.5 py-4 text-[13px] leading-relaxed text-ed-muted">
                  Belum ada frame yang pernah kamu pakai. Frame yang kamu pilih akan muncul di sini
                  supaya gampang dipakai lagi.
                </p>
              ) : visibleTemplates.length === 0 && !showNoFrameTile ? (
                <p className="rounded-md border border-dashed border-ed-line bg-ed-fill px-3.5 py-4 text-[13px] leading-relaxed text-ed-muted">
                  {searching
                    ? 'Coba kata lain seperti natal, korea, atau vintage, atau hapus pencarian untuk melihat semua frame.'
                    : 'Belum ada frame untuk kategori ini.'}
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {showNoFrameTile ? (
                    <FrameTile
                      template={null}
                      layoutId={layoutId}
                      active={activeTemplate === null}
                      onPick={() => actions.chooseTemplate(null)}
                    />
                  ) : null}
                  {visibleTemplates.map((item) => (
                    <FrameTile
                      key={item.id}
                      template={item}
                      layoutId={layoutId}
                      active={activeTemplate?.id === item.id}
                      onPick={() => actions.chooseTemplate(item.id)}
                    />
                  ))}
                </div>
              )}

              {activeTemplate ? (
                <section className="border-t border-ed-line pt-4">
                  <SectionTitle>Warna aksen</SectionTitle>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {activeTemplate.accentChoices.map((color) => {
                      const active = doc.accent.toLowerCase() === color.toLowerCase()
                      const label = ACCENT_LABELS[color] ?? color
                      return (
                        <button
                          key={color}
                          type="button"
                          aria-label={`Warna aksen ${label}`}
                          aria-pressed={active}
                          title={label}
                          onClick={() => actions.setAccent(color)}
                          className={`flex h-11 w-11 items-center justify-center rounded-full border-2 transition-colors ${active ? 'border-ed-focus' : 'border-ed-line-strong hover:border-ed-text'}`}
                        >
                          <span
                            className="flex h-7 w-7 items-center justify-center rounded-full border border-black/15"
                            style={{ background: color }}
                          >
                            {active ? (
                              <Check
                                size={15}
                                strokeWidth={2}
                                aria-hidden="true"
                                className={color === '#1f1b2d' ? 'text-white' : 'text-[#1f1b2d]'}
                              />
                            ) : null}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-ed-muted">
                    Aksen dipakai untuk pita, garis, nomor slot, dan teks berlabel aksen.
                  </p>
                </section>
              ) : (
                <p className="text-xs leading-relaxed text-ed-muted">
                  Tanpa frame, foto tampil polos di atas latar pilihan. Kamu tetap bisa menambah
                  teks dan stiker.
                </p>
              )}
            </>
          ) : null}

          {step === 'potongan' ? (
            <>
              <section>
                <SectionTitle
                  aside={<span className="text-xs text-ed-muted">{photos.length} slot</span>}
                >
                  Pilih foto
                </SectionTitle>
                {photos.length === 0 ? (
                  <p className="mt-2 rounded-md border border-dashed border-ed-line bg-ed-fill px-3.5 py-4 text-[13px] leading-relaxed text-ed-muted">
                    Belum ada foto di sesi ini. Kembali ke jepretan untuk mengambil atau mengunggah
                    foto.
                  </p>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Pilih foto">
                    {photos.map((photo, index) => (
                      <Chip
                        key={index}
                        active={cropIndex === index}
                        onClick={() => onCropIndexChange(index)}
                      >
                        Foto {index + 1}
                        {photo ? '' : ' (kosong)'}
                      </Chip>
                    ))}
                  </div>
                )}
              </section>
              {photos.length > 0 ? (
                <section className="space-y-1 border-t border-ed-line pt-4">
                  <p className="text-[13px] font-medium text-ed-text">
                    Pengaturan untuk foto {cropIndex + 1}
                  </p>
                  <SliderField
                    label="Zoom"
                    value={crop.zoom}
                    display={`${crop.zoom.toFixed(2)}x`}
                    min={1}
                    max={3}
                    step={0.01}
                    onChange={(value) => actions.setCrop(cropIndex, { zoom: value }, 'crop-zoom')}
                  />
                  <SliderField
                    label="Geser horizontal"
                    value={crop.offsetX}
                    display={`${Math.round(crop.offsetX * 100)}%`}
                    min={-1}
                    max={1}
                    step={0.01}
                    onChange={(value) => actions.setCrop(cropIndex, { offsetX: value }, 'crop-x')}
                  />
                  <SliderField
                    label="Geser vertikal"
                    value={crop.offsetY}
                    display={`${Math.round(crop.offsetY * 100)}%`}
                    min={-1}
                    max={1}
                    step={0.01}
                    onChange={(value) => actions.setCrop(cropIndex, { offsetY: value }, 'crop-y')}
                  />
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      aria-pressed={Boolean(crop.flipX)}
                      onClick={() =>
                        actions.setCrop(cropIndex, { flipX: !crop.flipX }, 'crop-flip')
                      }
                      className={`inline-flex h-11 items-center gap-2 rounded-md border px-3.5 text-[13px] font-semibold transition-colors ${crop.flipX ? CHIP_ACTIVE : CHIP_IDLE}`}
                    >
                      <FlipHorizontal2 size={17} strokeWidth={1.5} aria-hidden="true" />
                      Balik cermin
                    </button>
                    <button
                      type="button"
                      aria-pressed={Boolean(crop.flipY)}
                      onClick={() =>
                        actions.setCrop(cropIndex, { flipY: !crop.flipY }, 'crop-flip-y')
                      }
                      className={`inline-flex h-11 items-center gap-2 rounded-md border px-3.5 text-[13px] font-semibold transition-colors ${crop.flipY ? CHIP_ACTIVE : CHIP_IDLE}`}
                    >
                      <FlipVertical2 size={17} strokeWidth={1.5} aria-hidden="true" />
                      Balik vertikal
                    </button>
                    {cropDirty ? (
                      <button
                        type="button"
                        onClick={() => actions.resetCrop(cropIndex)}
                        className={TOOL_BTN}
                      >
                        Reset foto {cropIndex + 1}
                      </button>
                    ) : null}
                  </div>
                </section>
              ) : null}
            </>
          ) : null}

          {step === 'latar' ? (
            <>
              {activeTemplate ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-ed-line bg-ed-fill px-3.5 py-3">
                  <p className="text-[13px] text-ed-muted-2">
                    {customBgOn
                      ? `Frame ${activeTemplate.name} punya latar bawaan.`
                      : `Latar bawaan frame ${activeTemplate.name} sedang dipakai.`}
                  </p>
                  {customBgOn ? (
                    <button
                      type="button"
                      onClick={actions.useTemplateBackground}
                      className="inline-flex h-11 items-center rounded-md border border-ed-line-strong px-3.5 text-[13px] font-semibold text-ed-text transition-colors hover:bg-ed-hover"
                    >
                      Pakai latar frame
                    </button>
                  ) : null}
                </div>
              ) : null}

              <section className="border-t border-ed-line pt-4">
                <SectionTitle
                  aside={
                    <span className="text-xs text-ed-muted">{BACKDROP_LIST.length} korden</span>
                  }
                >
                  Latar korden
                </SectionTitle>
                <p className="mt-1 text-xs leading-relaxed text-ed-muted">
                  Ganti latar asli di semua jepretan dengan korden yang sama, jadi seolah difoto di
                  satu lokasi. Wajah dan badan dipisahkan otomatis di browser ini.
                </p>
                {activeBackdrop && backdropState === 'loading' ? (
                  <p role="status" className="mt-2 flex items-center gap-2 text-xs text-ed-muted-2">
                    <span
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-ed-focus border-t-transparent motion-reduce:animate-none"
                    />
                    Memproses latar {activeBackdrop.name} untuk semua jepretan...
                  </p>
                ) : null}
                {activeBackdrop && backdropState === 'error' ? (
                  <p
                    role="alert"
                    className="mt-2 rounded-md border border-ed-danger/50 bg-ed-danger/10 px-3 py-2 text-xs leading-relaxed text-ed-danger-text"
                  >
                    Latar pas foto gagal dimuat di browser ini. Jepretan tetap memakai latar asli.
                    Muat ulang halaman lalu coba lagi.
                  </p>
                ) : null}
                {activeBackdrop && backdropState === 'partial' ? (
                  <p
                    role="status"
                    className="mt-2 rounded-md border border-ed-highlight/40 bg-ed-warn-soft px-3 py-2 text-xs leading-relaxed text-ed-warn-text"
                  >
                    Ada jepretan yang orangnya tidak terdeteksi, jadi jepretan itu tetap memakai
                    latar asli.
                  </p>
                ) : null}
                {activeBackdrop && backdropState === 'ready' ? (
                  <p role="status" className="mt-2 text-xs leading-relaxed text-ed-muted">
                    Latar {activeBackdrop.name} aktif di semua jepretan. Potongan dan filter tetap
                    berlaku.
                  </p>
                ) : null}
                <div className="mt-2" role="group" aria-label="Pilihan latar pas foto">
                  <button
                    type="button"
                    aria-pressed={!activeBackdrop}
                    aria-label="Tanpa latar pas foto"
                    onClick={() => actions.setBackdrop(null)}
                    className={`flex h-11 w-full items-center justify-between gap-2 rounded-md border-2 px-3 text-left text-[13px] font-medium text-ed-text transition-colors ${!activeBackdrop ? CARD_ACTIVE : CARD_IDLE}`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <ImageOff size={16} strokeWidth={1.5} aria-hidden="true" />
                      <span className="truncate">Latar asli (tanpa ganti latar)</span>
                    </span>
                    {!activeBackdrop ? (
                      <Check
                        size={15}
                        strokeWidth={2}
                        aria-hidden="true"
                        className="shrink-0 text-ed-accent-line"
                      />
                    ) : null}
                  </button>

                  <p className="mt-4 text-xs font-semibold text-ed-muted-2">Pilih korden</p>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {BACKDROP_LIST.map((preset) => (
                      <BackdropTile
                        key={preset.id}
                        preset={preset}
                        active={doc.backdropId === preset.id}
                        onPick={() => actions.setBackdrop(preset.id)}
                      />
                    ))}
                  </div>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-ed-muted">
                  Tips: latar asli yang polos dan cahaya cukup dari depan memberi potongan paling
                  rapi. Benda besar yang menempel di belakang badan bisa ikut terbawa.
                </p>
              </section>

              <section className="border-t border-ed-line pt-4">
                <SectionTitle>Latar sendiri</SectionTitle>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    id="editor-bg-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0]
                      if (file) actions.uploadBackground(file)
                      event.target.value = ''
                    }}
                  />
                  <label
                    htmlFor="editor-bg-upload"
                    className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-md border border-ed-line-strong px-3.5 text-[13px] font-semibold text-ed-text transition-colors hover:bg-ed-hover has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--ed-focus)]"
                  >
                    <Upload size={17} strokeWidth={1.5} aria-hidden="true" />
                    Unggah gambar
                  </label>
                  {doc.customBackground ? (
                    <button
                      type="button"
                      onClick={actions.clearCustomBackground}
                      className={TOOL_BTN}
                    >
                      <X size={16} strokeWidth={1.5} aria-hidden="true" />
                      Hapus latar sendiri
                    </button>
                  ) : null}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-ed-muted">
                  JPG, PNG, atau WebP maksimal 8 MB. Gambar dipotong otomatis mengikuti kanvas.
                </p>
                {doc.customBackground && customBgOn ? (
                  <div className="mt-2 flex items-center gap-3 rounded-md border border-ed-line bg-ed-fill p-2">
                    <img
                      src={doc.customBackground}
                      alt="Pratinjau latar sendiri"
                      className="h-12 w-12 rounded-sm object-cover"
                    />
                    <span className="text-xs text-ed-muted-2">Latar sendiri aktif.</span>
                  </div>
                ) : null}
              </section>

              <section className="border-t border-ed-line pt-4">
                <SectionTitle>Latar preset</SectionTitle>
                <div
                  className="mt-2 flex flex-wrap gap-1.5"
                  role="group"
                  aria-label="Kategori latar"
                >
                  {BG_CATS.map((cat) => (
                    <Chip key={cat.id} active={bgCat === cat.id} onClick={() => setBgCat(cat.id)}>
                      {cat.label}
                    </Chip>
                  ))}
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {visibleBackgrounds.map((background: BackgroundDef) => {
                    const active =
                      customBgOn && !doc.customBackground && doc.backgroundId === background.id
                    return (
                      <button
                        key={background.id}
                        type="button"
                        aria-pressed={active}
                        aria-label={`Latar ${background.name}`}
                        onClick={() => actions.setBackground(background.id)}
                        className={`rounded-md border-2 p-1 text-left transition-colors ${active ? CARD_ACTIVE : CARD_IDLE}`}
                      >
                        <span
                          className="relative block h-14 w-full rounded-sm border border-ed-line"
                          style={{ background: background.preview }}
                        >
                          {active ? (
                            <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#ff6b5e] text-ed-on-accent">
                              <Check size={12} strokeWidth={2} aria-hidden="true" />
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-1 block truncate text-[11px] font-medium text-ed-text">
                          {background.name}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </section>
            </>
          ) : null}

          {step === 'filter' ? (
            <>
              <section>
                <SectionTitle
                  aside={<span className="text-xs text-ed-muted">{FILTER_LIST.length} preset</span>}
                >
                  Preset warna
                </SectionTitle>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {FILTER_LIST.map((preset) => {
                    const active = doc.filterId === preset.id
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => actions.setFilter(preset.id)}
                        className={`rounded-md border-2 p-1 text-left transition-colors ${active ? CARD_ACTIVE : CARD_IDLE}`}
                      >
                        <span className="relative block aspect-square w-full overflow-hidden rounded-sm border border-ed-line bg-ed-stage">
                          <img
                            src={filterSample}
                            alt=""
                            className="h-full w-full object-cover"
                            style={{ filter: filterCss(preset.id) }}
                          />
                          {active ? (
                            <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#ff6b5e] text-ed-on-accent">
                              <Check size={12} strokeWidth={2} aria-hidden="true" />
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-1 block truncate text-[11px] font-medium text-ed-text">
                          {preset.label}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </section>

              <section className="border-t border-ed-line pt-4">
                <SectionTitle>Penyesuaian</SectionTitle>
                <div className="mt-1 space-y-1">
                  <SliderField
                    label="Kecerahan"
                    value={doc.filterAdjust.brightness}
                    display={`${doc.filterAdjust.brightness > 0 ? '+' : ''}${doc.filterAdjust.brightness}`}
                    min={-50}
                    max={50}
                    step={1}
                    onChange={(value) => actions.setFilterAdjust('brightness', value)}
                  />
                  <SliderField
                    label="Kontras"
                    value={doc.filterAdjust.contrast}
                    display={`${doc.filterAdjust.contrast > 0 ? '+' : ''}${doc.filterAdjust.contrast}`}
                    min={-50}
                    max={50}
                    step={1}
                    onChange={(value) => actions.setFilterAdjust('contrast', value)}
                  />
                  <SliderField
                    label="Saturasi"
                    value={doc.filterAdjust.saturation}
                    display={`${doc.filterAdjust.saturation > 0 ? '+' : ''}${doc.filterAdjust.saturation}`}
                    min={-50}
                    max={50}
                    step={1}
                    onChange={(value) => actions.setFilterAdjust('saturation', value)}
                  />
                  <SliderField
                    label="Kehangatan"
                    value={doc.filterAdjust.temperature ?? 0}
                    display={`${(doc.filterAdjust.temperature ?? 0) > 0 ? '+' : ''}${doc.filterAdjust.temperature ?? 0}`}
                    min={-50}
                    max={50}
                    step={1}
                    onChange={(value) => actions.setFilterAdjust('temperature', value)}
                  />
                  <SliderField
                    label="Vignette"
                    value={doc.filterAdjust.vignette ?? 0}
                    display={`${doc.filterAdjust.vignette ?? 0}`}
                    min={0}
                    max={60}
                    step={1}
                    onChange={(value) => actions.setFilterAdjust('vignette', value)}
                  />
                </div>
                {adjustDirty ? (
                  <button
                    type="button"
                    onClick={actions.resetFilterAdjust}
                    className={`${TOOL_BTN} mt-2`}
                  >
                    Reset penyesuaian
                  </button>
                ) : null}
              </section>
            </>
          ) : null}

          {step === 'teks' ? (
            <>
              <section>
                <SectionTitle>Teks otomatis</SectionTitle>
                <div className="mt-2 grid grid-cols-2 gap-2.5">
                  {(
                    [
                      ['names', 'Nama'],
                      ['title', 'Judul momen'],
                      ['room', 'Nama ruang'],
                      ['date', 'Tanggal'],
                    ] as Array<[keyof EditorDynamicText, string]>
                  ).map(([key, label]) => {
                    const id = `editor-dynamic-${key}`
                    return (
                      <div key={key} className="flex flex-col gap-1">
                        <label htmlFor={id} className="text-xs font-medium text-ed-muted-2">
                          {label}
                        </label>
                        <input
                          id={id}
                          type="text"
                          value={doc.dynamic[key]}
                          maxLength={60}
                          onChange={(event) => actions.updateDynamic(key, event.target.value)}
                          className={INPUT_CLASS}
                        />
                      </div>
                    )
                  })}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-ed-muted">
                  Nilai ini mengisi variabel {'{{names}}'}, {'{{title}}'}, {'{{room}}'}, dan{' '}
                  {'{{date}}'} di teks template.
                </p>
              </section>

              <section className="border-t border-ed-line pt-4">
                <SectionTitle
                  aside={<span className="text-xs text-ed-muted">{doc.textItems.length} teks</span>}
                >
                  Teks di kanvas
                </SectionTitle>
                {doc.textItems.length === 0 ? (
                  <p className="mt-2 text-[13px] leading-relaxed text-ed-muted">
                    Belum ada teks. Tambahkan teks baru atau pilih frame untuk memakai teks
                    otomatis.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-3">
                    {doc.textItems.map((item) => {
                      const fieldId = `editor-text-${item.id}`
                      const colorId = `editor-text-color-${item.id}`
                      const effectId = `editor-text-effect-${item.id}`
                      const effectColorId = `editor-text-effect-color-${item.id}`
                      const fontId = `editor-text-font-${item.id}`
                      const rotateId = `editor-text-rotate-${item.id}`
                      const active = selectedText?.id === item.id
                      return (
                        <li
                          key={item.id}
                          className={`${CARD_CLASS} ${active ? CARD_ACTIVE : 'border-ed-line-strong bg-ed-fill'}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <label htmlFor={fieldId} className="text-xs font-semibold text-ed-text">
                              {item.label}
                              {item.custom ? ' (tambahan)' : ''}
                            </label>
                            <button
                              type="button"
                              aria-label={`Hapus teks ${item.label}`}
                              onClick={() => actions.removeText(item.id)}
                              className="inline-flex h-11 w-11 items-center justify-center rounded-md text-ed-danger-text transition-colors hover:bg-ed-danger/15"
                            >
                              <Trash2 size={17} strokeWidth={1.5} aria-hidden="true" />
                            </button>
                          </div>
                          <textarea
                            id={fieldId}
                            rows={2}
                            value={item.value}
                            onFocus={() => onSelect({ type: 'text', id: item.id })}
                            onChange={(event) =>
                              actions.updateText(
                                item.id,
                                { value: event.target.value },
                                `text-${item.id}`,
                              )
                            }
                            className="mt-1 w-full resize-y rounded-sm border border-ed-line-strong bg-ed-input px-2.5 py-2 text-sm text-ed-text focus:border-ed-focus"
                          />
                          <p className="mt-1 text-[11px] text-ed-muted">
                            Kosongkan untuk menyembunyikan. Bisa memakai variabel di atas.
                          </p>

                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            {(
                              [
                                ['left', 'Rata kiri', AlignLeft],
                                ['center', 'Rata tengah', AlignCenter],
                                ['right', 'Rata kanan', AlignRight],
                              ] as const
                            ).map(([align, label, Icon]) => (
                              <button
                                key={align}
                                type="button"
                                aria-label={`${label} untuk ${item.label}`}
                                aria-pressed={item.align === align}
                                onClick={() => actions.updateText(item.id, { align })}
                                className={`inline-flex h-11 w-11 items-center justify-center rounded-md border transition-colors ${item.align === align ? 'border-ed-accent-line bg-[#ff6b5e] text-ed-on-accent' : 'border-ed-line-strong text-ed-muted-2 hover:border-ed-text hover:bg-ed-hover'}`}
                              >
                                <Icon size={17} strokeWidth={1.5} aria-hidden="true" />
                              </button>
                            ))}
                            <button
                              type="button"
                              aria-pressed={Boolean(item.uppercase)}
                              onClick={() =>
                                actions.updateText(item.id, { uppercase: !item.uppercase })
                              }
                              className={`inline-flex h-11 items-center rounded-md border px-3 text-[12px] font-semibold transition-colors ${item.uppercase ? 'border-ed-accent-line bg-[#ff6b5e] text-ed-on-accent' : 'border-ed-line-strong text-ed-muted-2 hover:border-ed-text hover:bg-ed-hover'}`}
                            >
                              Kapital
                            </button>
                          </div>

                          <div className="mt-2 grid grid-cols-2 gap-2">
                            <div className="flex flex-col gap-1">
                              <label
                                htmlFor={effectId}
                                className="text-[11px] font-medium text-ed-muted-2"
                              >
                                Gaya
                              </label>
                              <select
                                id={effectId}
                                value={item.effect ?? 'none'}
                                onChange={(event) =>
                                  actions.updateText(item.id, {
                                    effect: event.target.value as TextEffect,
                                  })
                                }
                                className={SELECT_CLASS}
                              >
                                {EFFECT_OPTIONS.map((option) => (
                                  <option key={option.value} value={option.value}>
                                    {option.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="flex flex-col gap-1">
                              <label
                                htmlFor={colorId}
                                className="text-[11px] font-medium text-ed-muted-2"
                              >
                                Warna
                              </label>
                              <select
                                id={colorId}
                                value={item.color}
                                onChange={(event) =>
                                  actions.updateText(item.id, {
                                    color: event.target.value as EditorColorToken,
                                  })
                                }
                                className={SELECT_CLASS}
                              >
                                {COLOR_OPTIONS.map((option) => (
                                  <option key={option.value} value={option.value}>
                                    {option.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                            {(item.effect ?? 'none') !== 'none' ? (
                              <div className="flex flex-col gap-1">
                                <label
                                  htmlFor={effectColorId}
                                  className="text-[11px] font-medium text-ed-muted-2"
                                >
                                  Warna efek
                                </label>
                                <select
                                  id={effectColorId}
                                  value={item.effectColor ?? ''}
                                  onChange={(event) =>
                                    actions.updateText(item.id, {
                                      effectColor: event.target.value
                                        ? (event.target.value as EditorColorToken)
                                        : undefined,
                                    })
                                  }
                                  className={SELECT_CLASS}
                                >
                                  <option value="">Otomatis</option>
                                  {COLOR_OPTIONS.map((option) => (
                                    <option key={option.value} value={option.value}>
                                      {option.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            ) : null}
                            <div className="flex flex-col gap-1">
                              <label
                                htmlFor={fontId}
                                className="text-[11px] font-medium text-ed-muted-2"
                              >
                                Huruf
                              </label>
                              <select
                                id={fontId}
                                value={item.font}
                                onChange={(event) =>
                                  actions.updateText(item.id, {
                                    font: event.target.value as EditorFont,
                                  })
                                }
                                className={SELECT_CLASS}
                              >
                                {FONT_OPTIONS.map((option) => (
                                  <option key={option.value} value={option.value}>
                                    {option.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div className="mt-2 space-y-1">
                            <SliderField
                              label="Ukuran teks"
                              value={clamp(item.size, 0.02, 0.1)}
                              display={`${Math.round(item.size * 1000) / 10}`}
                              min={0.02}
                              max={0.1}
                              step={0.002}
                              onChange={(value) =>
                                actions.updateText(item.id, { size: value }, `text-size-${item.id}`)
                              }
                            />
                            <SliderField
                              label="Jarak huruf"
                              value={clamp(item.tracking ?? 0, -0.05, 0.3)}
                              display={`${(item.tracking ?? 0) > 0 ? '+' : ''}${(item.tracking ?? 0).toFixed(2)}`}
                              min={-0.05}
                              max={0.3}
                              step={0.01}
                              onChange={(value) =>
                                actions.updateText(
                                  item.id,
                                  { tracking: value },
                                  `text-tracking-${item.id}`,
                                )
                              }
                            />
                            <div>
                              <div className="flex items-baseline justify-between gap-2">
                                <label
                                  htmlFor={rotateId}
                                  className="text-[13px] font-medium text-ed-text"
                                >
                                  Putaran
                                </label>
                                <span className="text-xs tabular-nums text-ed-muted">
                                  {item.rotation ?? 0}°
                                </span>
                              </div>
                              <input
                                id={rotateId}
                                type="range"
                                min={-30}
                                max={30}
                                step={1}
                                value={item.rotation ?? 0}
                                onChange={(event) =>
                                  actions.updateText(
                                    item.id,
                                    { rotation: Number(event.target.value) },
                                    `text-rot-${item.id}`,
                                  )
                                }
                                className="mt-1 h-11 w-full accent-[#ff6b5e]"
                              />
                            </div>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
                <button type="button" onClick={actions.addText} className={`${TOOL_BTN} mt-3`}>
                  <Plus size={17} strokeWidth={1.5} aria-hidden="true" />
                  Tambah teks
                </button>
              </section>
            </>
          ) : null}

          {step === 'stiker' ? (
            <>
              <section>
                <SectionTitle
                  aside={
                    <span className="text-xs text-ed-muted">{STICKERS_LIST.length} stiker</span>
                  }
                >
                  Pilih stiker
                </SectionTitle>
                <div
                  className="mt-2 flex flex-wrap gap-1.5"
                  role="group"
                  aria-label="Kategori stiker"
                >
                  {STICKER_CATS.map((cat) => (
                    <Chip
                      key={cat.id}
                      active={stickerCat === cat.id}
                      onClick={() => setStickerCat(cat.id)}
                    >
                      {cat.label}
                    </Chip>
                  ))}
                </div>
                <div className="mt-3 grid grid-cols-5 gap-1.5">
                  {visibleStickers.map((sticker) => (
                    <button
                      key={sticker.id}
                      type="button"
                      aria-label={`Tambahkan stiker ${sticker.name}`}
                      title={sticker.name}
                      onClick={() => actions.addSticker(sticker.id)}
                      className="flex h-12 items-center justify-center rounded-md border border-ed-line-strong bg-ed-fill p-1 transition-colors hover:border-ed-text hover:bg-ed-hover"
                    >
                      <StickerThumb stickerId={sticker.id} size={34} />
                    </button>
                  ))}
                </div>
                <input
                  ref={stickerInputRef}
                  id="editor-sticker-upload"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (file) actions.uploadCustomSticker(file)
                    event.target.value = ''
                  }}
                />
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <label
                    htmlFor="editor-sticker-upload"
                    className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-md border border-ed-line-strong px-3.5 text-[13px] font-semibold text-ed-text transition-colors hover:bg-ed-hover has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#ffc857]"
                  >
                    <ImagePlus size={17} strokeWidth={1.5} aria-hidden="true" />
                    Unggah stiker sendiri
                  </label>
                  <span className="text-xs text-ed-muted">PNG, JPG, atau WebP maksimal 2 MB.</span>
                </div>
              </section>

              {selectedSticker ? (
                <section className="border-t border-ed-line pt-4">
                  <SectionTitle>Stiker terpilih</SectionTitle>
                  <div className="mt-1 space-y-1">
                    <SliderField
                      label="Ukuran"
                      value={selectedSticker.size}
                      display={`${Math.round(selectedSticker.size * 100)}%`}
                      min={0.08}
                      max={0.6}
                      step={0.005}
                      onChange={(value) =>
                        actions.updateSticker(selectedSticker.id, { size: value }, 'sticker-size')
                      }
                    />
                    <SliderField
                      label="Putaran"
                      value={selectedSticker.rotation}
                      display={`${selectedSticker.rotation}°`}
                      min={-180}
                      max={180}
                      step={1}
                      onChange={(value) =>
                        actions.updateSticker(
                          selectedSticker.id,
                          { rotation: value },
                          'sticker-rot',
                        )
                      }
                    />
                    <SliderField
                      label="Kepekatan"
                      value={selectedSticker.opacity}
                      display={`${Math.round(selectedSticker.opacity * 100)}%`}
                      min={0.2}
                      max={1}
                      step={0.05}
                      onChange={(value) =>
                        actions.updateSticker(selectedSticker.id, { opacity: value }, 'sticker-op')
                      }
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => actions.duplicateSticker(selectedSticker.id)}
                      className={TOOL_BTN}
                    >
                      <Copy size={16} strokeWidth={1.5} aria-hidden="true" />
                      Duplikat
                    </button>
                    <button
                      type="button"
                      onClick={() => actions.removeSticker(selectedSticker.id)}
                      className={DANGER_BTN}
                    >
                      <Trash2 size={16} strokeWidth={1.5} aria-hidden="true" />
                      Hapus
                    </button>
                  </div>
                </section>
              ) : (
                <p className="text-[13px] leading-relaxed text-ed-muted">
                  {doc.stickers.length > 0
                    ? 'Ketuk stiker di kanvas untuk mengatur ukuran, putaran, dan kepekatannya.'
                    : 'Belum ada stiker di kanvas. Ketuk salah satu stiker di atas untuk menempelkannya.'}
                </p>
              )}
            </>
          ) : null}

          {step === 'bingkai' ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <button
                type="button"
                aria-pressed={doc.borderId === null}
                aria-label="Tanpa bingkai"
                onClick={() => actions.setBorder(null)}
                className={`rounded-md border-2 p-1.5 text-left transition-colors ${doc.borderId === null ? CARD_ACTIVE : CARD_IDLE}`}
              >
                <BorderSwatch border={null} />
                <span className="mt-1.5 flex items-center justify-between gap-1 px-0.5">
                  <span className="truncate text-[11px] font-semibold text-ed-text">
                    Tanpa bingkai
                  </span>
                  {doc.borderId === null ? (
                    <Check size={14} strokeWidth={1.5} aria-hidden="true" className="shrink-0" />
                  ) : null}
                </span>
              </button>
              {BORDERS.map((border) => {
                const active = doc.borderId === border.id
                return (
                  <button
                    key={border.id}
                    type="button"
                    aria-pressed={active}
                    aria-label={`Bingkai ${border.name}`}
                    title={border.description}
                    onClick={() => actions.setBorder(border.id)}
                    className={`rounded-md border-2 p-1.5 text-left transition-colors ${active ? CARD_ACTIVE : CARD_IDLE}`}
                  >
                    <BorderSwatch border={border} />
                    <span className="mt-1.5 flex items-center justify-between gap-1 px-0.5">
                      <span className="truncate text-[11px] font-semibold text-ed-text">
                        {border.name}
                      </span>
                      {active ? (
                        <Check
                          size={14}
                          strokeWidth={1.5}
                          aria-hidden="true"
                          className="shrink-0 text-ed-highlight"
                        />
                      ) : null}
                    </span>
                  </button>
                )
              })}
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-ed-line bg-ed-panel/95 px-4 py-3 backdrop-blur-sm sm:px-5">
        <button
          type="button"
          onClick={onPrev}
          disabled={isFirst}
          className="inline-flex h-12 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-ed-line-strong px-3 text-[13px] font-semibold text-ed-text transition-colors hover:bg-ed-hover disabled:cursor-not-allowed disabled:opacity-40 sm:px-4"
        >
          <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
          Sebelumnya
        </button>
        <button
          type="button"
          onClick={onNext}
          className="inline-flex h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-[#ff6b5e] px-3 text-[13px] font-semibold text-ed-on-accent transition-[filter,transform] hover:brightness-105 active:translate-y-0.5 sm:px-4 sm:text-sm"
        >
          {nextLabel}
          {nextIcon ?? <ArrowRight size={17} strokeWidth={1.5} aria-hidden="true" />}
        </button>
      </div>
    </div>
  )
}
