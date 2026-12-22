import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from 'react'
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Maximize2,
  Minus,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Trash2,
  Undo2,
} from 'lucide-react'
import { getLayoutById, isLayoutId } from '@barengbooth/shared'
import { ExportDialog } from './ExportDialog'
import { EditorPanel } from './EditorPanel'
import { EDITOR_STEPS, type EditorActions, type EditorTab } from '@/lib/editor/editorSteps'
import { StickerThumb } from './StickerThumb'
import { getSticker, getTemplate, isTemplateCompatible } from '@/lib/editor/catalog'
import { loadRecentTemplates, pushRecentTemplate } from '@/lib/editor/recent'
import {
  applyFilterToImage,
  computeGeometry,
  drawDocument,
  filterCacheKey,
  getCrop,
  hitTestSelection,
  isFilterIdentity,
} from '@/lib/editor/render'
import { loadEditorState, saveEditorState } from '@/lib/editor/storage'
import { applyBackdropToImage, getBackdrop, type BackdropState } from '@/lib/editor/photoBackdrop'
import {
  clamp,
  textItemsFromTemplate,
  type EditorCrop,
  type EditorDoc,
  type EditorDynamicText,
  type EditorSelection,
  type FilterAdjust,
} from '@/lib/editor/types'
import { loadImage } from '@/lib/image'

export interface EditorProps {
  /** Data URL per sel layout; null berarti sel kosong. */
  photos: (string | null)[]
  initialDoc: EditorDoc
  /** Kunci autosave IndexedDB, misal "solo" atau "room-ABCD-ses123". */
  storageKey: string
  /** Lewati pemulihan draf IndexedDB saat template dipilih lewat tautan. */
  skipRestore?: boolean
  roomCode?: string | null
  headerEyebrow?: string
  headerTitle?: string
  backLabel?: string
  onBack?: () => void
}

interface DragState {
  before: EditorDoc
  type: 'sticker' | 'text'
  id: string
  startX: number
  startY: number
  origX: number
  origY: number
  moved: boolean
}

interface PanState {
  startX: number
  startY: number
  scrollLeft: number
  scrollTop: number
}

interface PinchState {
  startDist: number
  startZoom: number
}

const ZOOM_MIN = 1
const ZOOM_MAX = 4
const ZOOM_STEP = 0.25

const ICON_BTN =
  'inline-flex h-11 items-center justify-center gap-1.5 rounded-md border border-ed-line-strong px-3 text-[13px] font-semibold text-ed-text transition-colors hover:bg-ed-hover disabled:cursor-not-allowed disabled:opacity-40'
const QUICK_BTN =
  'inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md border border-ed-line-strong text-ed-text transition-colors hover:bg-ed-hover disabled:cursor-not-allowed disabled:opacity-40'
const ZOOM_BTN =
  'inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-sm text-ed-text transition-colors hover:bg-ed-hover disabled:cursor-not-allowed disabled:opacity-40'

function newLocalId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Gagal membaca file.'))
    reader.readAsDataURL(file)
  })
}

async function downscaleBackground(file: File): Promise<string> {
  const dataUrl = await readFileAsDataUrl(file)
  const image = await loadImage(dataUrl)
  if (!image) throw new Error('Gambar tidak bisa dibaca.')
  const maxEdge = 1600
  const scale = Math.min(1, maxEdge / Math.max(image.width, image.height))
  const width = Math.max(1, Math.round(image.width * scale))
  const height = Math.max(1, Math.round(image.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Kanvas tidak tersedia.')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(image, 0, 0, width, height)
  return canvas.toDataURL('image/jpeg', 0.9)
}

async function downscaleSticker(file: File): Promise<string> {
  const dataUrl = await readFileAsDataUrl(file)
  const image = await loadImage(dataUrl)
  if (!image) throw new Error('Gambar tidak bisa dibaca.')
  const maxEdge = 360
  const scale = Math.min(1, maxEdge / Math.max(image.width, image.height))
  const width = Math.max(1, Math.round(image.width * scale))
  const height = Math.max(1, Math.round(image.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Kanvas tidak tersedia.')
  ctx.drawImage(image, 0, 0, width, height)
  return canvas.toDataURL('image/png')
}

export function Editor({
  photos,
  initialDoc,
  storageKey,
  skipRestore = false,
  roomCode,
  headerEyebrow = 'Editor',
  headerTitle = 'Hias hasil photobooth',
  backLabel = 'Kembali',
  onBack,
}: EditorProps) {
  const [doc, setDoc] = useState<EditorDoc>(initialDoc)
  const [selection, setSelection] = useState<EditorSelection | null>(null)
  const [step, setStep] = useState<EditorTab>('frame')
  const [cropIndex, setCropIndex] = useState(0)
  const [exportOpen, setExportOpen] = useState(false)
  const [history, setHistory] = useState({ canUndo: false, canRedo: false })
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  const [renderTick, setRenderTick] = useState(0)
  const [imagesTick, setImagesTick] = useState(0)
  const [customBgTick, setCustomBgTick] = useState(0)
  const [stickerTick, setStickerTick] = useState(0)
  const [recentTemplates, setRecentTemplates] = useState<string[]>(() => loadRecentTemplates())
  const [backdropState, setBackdropState] = useState<BackdropState>('idle')
  const [toast, setToast] = useState<string | null>(null)
  const [zoom, setZoom] = useState(ZOOM_MIN)
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 })
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false)

  const docRef = useRef(doc)
  docRef.current = doc
  const initialDocRef = useRef(initialDoc)
  initialDocRef.current = initialDoc
  const photosRef = useRef(photos)
  photosRef.current = photos
  const selectionRef = useRef(selection)
  selectionRef.current = selection

  const pastRef = useRef<EditorDoc[]>([])
  const futureRef = useRef<EditorDoc[]>([])
  const lastCoalesceRef = useRef<{ key: string; time: number } | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const panRef = useRef<PanState | null>(null)
  const pinchRef = useRef<PinchState | null>(null)
  const touchPointsRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const zoomRef = useRef(zoom)
  zoomRef.current = zoom
  const zoomAnchorRef = useRef<{ rx: number; ry: number } | null>(null)
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const mobileTriggerRef = useRef<HTMLButtonElement | null>(null)
  const mobileCloseRef = useRef<HTMLButtonElement | null>(null)

  const imagesRef = useRef<(HTMLImageElement | null)[]>([])
  const filteredRef = useRef<(HTMLCanvasElement | HTMLImageElement | null)[]>([])
  const customBgRef = useRef<HTMLImageElement | null>(null)
  const stickerImagesRef = useRef<Record<string, HTMLImageElement>>({})
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const photosKey = useMemo(
    () => photos.map((photo) => (photo ? `${photo.length}:${photo.slice(-24)}` : 'x')).join('|'),
    [photos],
  )
  const filterKey = filterCacheKey(doc)
  const backdropKey = getBackdrop(doc.backdropId) ? (doc.backdropId as string) : ''
  const activeLayoutId = doc.layoutId

  // Muat/edit ulang dokumen ketika kunci sesi berubah.
  useEffect(() => {
    let alive = true
    pastRef.current = []
    futureRef.current = []
    lastCoalesceRef.current = null
    dragRef.current = null
    docRef.current = initialDocRef.current
    setDoc(initialDocRef.current)
    setSelection(null)
    setStep('frame')
    setCropIndex(0)
    setHistory({ canUndo: false, canRedo: false })
    setLoadedKey(null)
    const restore = skipRestore ? Promise.resolve(null) : loadEditorState(storageKey)
    restore
      .then((saved) => {
        if (!alive) return
        if (
          saved?.doc &&
          isLayoutId(saved.doc.layoutId) &&
          Array.isArray(saved.doc.stickers) &&
          Array.isArray(saved.doc.textItems)
        ) {
          const savedAdjust: Partial<FilterAdjust> = saved.doc.filterAdjust ?? {}
          const restored: EditorDoc = {
            ...saved.doc,
            filterAdjust: {
              brightness: savedAdjust.brightness ?? 0,
              contrast: savedAdjust.contrast ?? 0,
              saturation: savedAdjust.saturation ?? 0,
              temperature: savedAdjust.temperature ?? 0,
              vignette: savedAdjust.vignette ?? 0,
            },
            backdropId: getBackdrop(saved.doc.backdropId) ? saved.doc.backdropId : null,
          }
          docRef.current = restored
          setDoc(restored)
        }
      })
      .finally(() => {
        if (alive) setLoadedKey(storageKey)
      })
    return () => {
      alive = false
    }
  }, [storageKey, skipRestore])

  // Autosave ke IndexedDB setelah perubahan berhenti 400 ms.
  useEffect(() => {
    if (loadedKey !== storageKey) return
    const timer = window.setTimeout(() => {
      void saveEditorState(storageKey, doc)
    }, 400)
    return () => window.clearTimeout(timer)
  }, [doc, storageKey, loadedKey])

  // Muat gambar foto.
  useEffect(() => {
    let alive = true
    Promise.all(
      photosRef.current.map((src) => (src ? loadImage(src) : Promise.resolve(null))),
    ).then((loaded) => {
      if (!alive) return
      imagesRef.current = loaded
      setImagesTick((tick) => tick + 1)
    })
    return () => {
      alive = false
    }
  }, [photosKey])

  // Terapkan latar pas foto lalu filter ke gambar (debounce kecil saat slider digeser).
  useEffect(() => {
    let alive = true
    if (backdropKey) setBackdropState('loading')
    else setBackdropState('idle')
    const timer = window.setTimeout(
      () => {
        const current = docRef.current
        void (async () => {
          let missingPerson = false
          let failed = false
          const composed = await Promise.all(
            imagesRef.current.map(async (image, index) => {
              if (!image) return null
              if (!backdropKey) return image
              try {
                const result = await applyBackdropToImage(
                  image,
                  backdropKey,
                  1100,
                  photosRef.current[index] ?? String(index),
                )
                if (!result.personDetected) missingPerson = true
                return result.image
              } catch {
                failed = true
                return image
              }
            }),
          )
          if (!alive) return
          const identity = isFilterIdentity(current)
          filteredRef.current = composed.map((image) => {
            if (!image) return null
            return identity ? image : applyFilterToImage(image, current, 1100)
          })
          if (backdropKey) {
            setBackdropState(failed ? 'error' : missingPerson ? 'partial' : 'ready')
          }
          setRenderTick((tick) => tick + 1)
        })()
      },
      backdropKey ? 120 : 80,
    )
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [filterKey, backdropKey, imagesTick])

  // Muat gambar latar sendiri.
  useEffect(() => {
    let alive = true
    if (!doc.customBackground) {
      customBgRef.current = null
      setRenderTick((tick) => tick + 1)
      return
    }
    loadImage(doc.customBackground).then((image) => {
      if (!alive) return
      customBgRef.current = image
      setCustomBgTick((tick) => tick + 1)
    })
    return () => {
      alive = false
    }
  }, [doc.customBackground])

  // Muat gambar stiker unggahan pengguna.
  useEffect(() => {
    let alive = true
    const missing = doc.stickers.filter(
      (item) => Boolean(item.src) && !stickerImagesRef.current[item.stickerId],
    )
    if (missing.length === 0) return
    Promise.all(
      missing.map(async (item) => {
        if (!item.src) return
        const image = await loadImage(item.src)
        if (image) stickerImagesRef.current[item.stickerId] = image
      }),
    ).then(() => {
      if (alive) setStickerTick((tick) => tick + 1)
    })
    return () => {
      alive = false
    }
  }, [doc.stickers])

  // Gambar ulang setelah semua font editor selesai dimuat.
  useEffect(() => {
    let alive = true
    if (typeof document !== 'undefined' && 'fonts' in document) {
      const families = [
        '600 24px "Fraunces Variable"',
        '600 24px "Plus Jakarta Sans Variable"',
        '600 24px "Caveat Variable"',
        '400 24px "Bungee"',
      ]
      void Promise.all(families.map((font) => document.fonts.load(font).catch(() => [])))
        .then(() => document.fonts.ready)
        .then(() => {
          if (alive) setRenderTick((tick) => tick + 1)
        })
    }
    return () => {
      alive = false
    }
  }, [])

  // Ukur area pratinjau agar kanvas selalu pas layar pada zoom 100%.
  useLayoutEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const measure = (): void => {
      const style = window.getComputedStyle(viewport)
      const width =
        viewport.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      const height =
        viewport.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
      const next = { width: Math.max(0, width), height: Math.max(0, height) }
      setStageSize((prev) =>
        prev.width === next.width && prev.height === next.height ? prev : next,
      )
    }
    measure()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure)
      return () => window.removeEventListener('resize', measure)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [])

  const zoomTo = useCallback((next: number): void => {
    const target = clamp(next, ZOOM_MIN, ZOOM_MAX)
    if (Math.abs(target - zoomRef.current) < 0.001) return
    const viewport = viewportRef.current
    if (viewport && viewport.scrollWidth > 0 && viewport.scrollHeight > 0) {
      zoomAnchorRef.current = {
        rx: (viewport.scrollLeft + viewport.clientWidth / 2) / viewport.scrollWidth,
        ry: (viewport.scrollTop + viewport.clientHeight / 2) / viewport.scrollHeight,
      }
    }
    zoomRef.current = target
    setZoom(target)
  }, [])

  // Pertahankan titik tengah pratinjau saat zoom berubah.
  useLayoutEffect(() => {
    const viewport = viewportRef.current
    const anchor = zoomAnchorRef.current
    if (!viewport || !anchor) return
    zoomAnchorRef.current = null
    if (zoomRef.current <= ZOOM_MIN) {
      viewport.scrollLeft = 0
      viewport.scrollTop = 0
      return
    }
    viewport.scrollLeft = anchor.rx * viewport.scrollWidth - viewport.clientWidth / 2
    viewport.scrollTop = anchor.ry * viewport.scrollHeight - viewport.clientHeight / 2
  }, [zoom])

  // Kembali ke pas layar saat layout kanvas berganti.
  useEffect(() => {
    zoomRef.current = ZOOM_MIN
    zoomAnchorRef.current = null
    setZoom(ZOOM_MIN)
    const viewport = viewportRef.current
    if (viewport) {
      viewport.scrollLeft = 0
      viewport.scrollTop = 0
    }
  }, [doc.layoutId])

  // Ctrl + gulir atau cubit trackpad untuk zoom pratinjau.
  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const onWheel = (event: WheelEvent): void => {
      if (!(event.ctrlKey || event.metaKey)) return
      event.preventDefault()
      zoomTo(zoomRef.current + (event.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP))
    }
    viewport.addEventListener('wheel', onWheel, { passive: false })
    return () => viewport.removeEventListener('wheel', onWheel)
  }, [zoomTo])

  // Bersihkan seleksi bila item sudah tidak ada.
  useEffect(() => {
    if (!selection) return
    const exists =
      selection.type === 'sticker'
        ? doc.stickers.some((item) => item.id === selection.id)
        : doc.textItems.some((item) => item.id === selection.id)
    if (!exists) setSelection(null)
  }, [doc, selection])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 4200)
    return () => window.clearTimeout(timer)
  }, [toast])

  const closeMobilePanel = useCallback((): void => {
    setMobilePanelOpen(false)
    window.requestAnimationFrame(() => mobileTriggerRef.current?.focus())
  }, [])

  useEffect(() => {
    if (mobilePanelOpen) mobileCloseRef.current?.focus()
  }, [mobilePanelOpen])

  useEffect(() => {
    if (!mobilePanelOpen) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || exportOpen) return
      closeMobilePanel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobilePanelOpen, exportOpen, closeMobilePanel])

  // Gambar pratinjau ke kanvas.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const geometry = computeGeometry(doc)
    const previewScale = Math.min(
      1,
      Math.min(2400, 1000 * zoom) / Math.max(geometry.width, geometry.height),
    )
    const targetWidth = Math.max(1, Math.round(geometry.width * previewScale))
    const targetHeight = Math.max(1, Math.round(geometry.height * previewScale))
    if (canvas.width !== targetWidth) canvas.width = targetWidth
    if (canvas.height !== targetHeight) canvas.height = targetHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, targetWidth, targetHeight)
    ctx.setTransform(previewScale, 0, 0, previewScale, 0, 0)
    drawDocument(ctx, doc, {
      images: filteredRef.current,
      customBackgroundImage: customBgRef.current,
      selection,
      stickerImages: stickerImagesRef.current,
    })
  }, [doc, selection, imagesTick, renderTick, customBgTick, stickerTick, zoom])

  const syncHistory = (): void => {
    setHistory({ canUndo: pastRef.current.length > 0, canRedo: futureRef.current.length > 0 })
  }

  const commit = useCallback(
    (updater: (prev: EditorDoc) => EditorDoc, coalesceKey?: string): void => {
      const prev = docRef.current
      const next = updater(prev)
      if (next === prev) return
      const now = Date.now()
      const coalesce =
        Boolean(coalesceKey) &&
        lastCoalesceRef.current?.key === coalesceKey &&
        now - (lastCoalesceRef.current?.time ?? 0) < 800
      if (!coalesce) {
        pastRef.current.push(prev)
        if (pastRef.current.length > 40) pastRef.current.shift()
        futureRef.current = []
      }
      lastCoalesceRef.current = coalesceKey ? { key: coalesceKey, time: now } : null
      docRef.current = next
      setDoc(next)
      setHistory({ canUndo: pastRef.current.length > 0, canRedo: false })
    },
    [],
  )

  const undo = useCallback((): void => {
    const previous = pastRef.current.pop()
    if (!previous) return
    futureRef.current.push(docRef.current)
    docRef.current = previous
    lastCoalesceRef.current = null
    setDoc(previous)
    setHistory({ canUndo: pastRef.current.length > 0, canRedo: true })
  }, [])

  const redo = useCallback((): void => {
    const next = futureRef.current.pop()
    if (!next) return
    pastRef.current.push(docRef.current)
    docRef.current = next
    lastCoalesceRef.current = null
    setDoc(next)
    setHistory({ canUndo: true, canRedo: futureRef.current.length > 0 })
  }, [])

  const moveSelection = useCallback(
    (dx: number, dy: number): void => {
      const current = selectionRef.current
      if (!current) return
      commit((prev) => {
        if (current.type === 'sticker') {
          return {
            ...prev,
            stickers: prev.stickers.map((item) =>
              item.id === current.id
                ? {
                    ...item,
                    x: clamp(item.x + dx, 0.02, 0.98),
                    y: clamp(item.y + dy, 0.02, 0.98),
                  }
                : item,
            ),
          }
        }
        return {
          ...prev,
          textItems: prev.textItems.map((item) =>
            item.id === current.id
              ? {
                  ...item,
                  x: clamp(item.x + dx, 0.02, 0.98),
                  y: clamp(item.y + dy, 0.02, 0.98),
                }
              : item,
          ),
        }
      }, `nudge-${current.type}-${current.id}`)
    },
    [commit],
  )

  const rotateSelection = useCallback(
    (delta: number): void => {
      const current = selectionRef.current
      if (!current) return
      if (current.type === 'sticker') {
        commit(
          (prev) => ({
            ...prev,
            stickers: prev.stickers.map((item) =>
              item.id === current.id ? { ...item, rotation: item.rotation + delta } : item,
            ),
          }),
          `rotate-${current.id}`,
        )
        return
      }
      commit(
        (prev) => ({
          ...prev,
          textItems: prev.textItems.map((item) =>
            item.id === current.id
              ? { ...item, rotation: clamp((item.rotation ?? 0) + delta, -30, 30) }
              : item,
          ),
        }),
        `rotate-${current.id}`,
      )
    },
    [commit],
  )

  const deleteSelection = useCallback((): void => {
    const current = selectionRef.current
    if (!current) return
    if (current.type === 'sticker') {
      commit((prev) => ({
        ...prev,
        stickers: prev.stickers.filter((item) => item.id !== current.id),
      }))
    } else {
      commit((prev) => ({
        ...prev,
        textItems: prev.textItems.filter((item) => item.id !== current.id),
      }))
    }
    setSelection(null)
  }, [commit])

  useEffect(() => {
    const handler = (event: KeyboardEvent): void => {
      if (exportOpen) return
      const target = event.target as HTMLElement | null
      if (target) {
        const tag = target.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
          return
        }
      }
      const mod = event.ctrlKey || event.metaKey
      const key = event.key.toLowerCase()
      if (mod && key === 'z') {
        event.preventDefault()
        if (event.shiftKey) redo()
        else undo()
        return
      }
      if (mod && key === 'y') {
        event.preventDefault()
        redo()
        return
      }
      const current = selectionRef.current
      if (!current) return
      if (key === 'delete' || key === 'backspace') {
        event.preventDefault()
        deleteSelection()
        return
      }
      if (key === 'escape') {
        setSelection(null)
        return
      }
      if (key === '[' || key === ']') {
        event.preventDefault()
        rotateSelection(key === ']' ? 5 : -5)
        return
      }
      const stepSize = event.shiftKey ? 0.02 : 0.005
      if (key === 'arrowleft') {
        event.preventDefault()
        moveSelection(-stepSize, 0)
      } else if (key === 'arrowright') {
        event.preventDefault()
        moveSelection(stepSize, 0)
      } else if (key === 'arrowup') {
        event.preventDefault()
        moveSelection(0, -stepSize)
      } else if (key === 'arrowdown') {
        event.preventDefault()
        moveSelection(0, stepSize)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [exportOpen, undo, redo, moveSelection, rotateSelection, deleteSelection])

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>): void => {
    if (event.pointerType === 'touch') {
      touchPointsRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
      if (touchPointsRef.current.size === 2) {
        const points = [...touchPointsRef.current.values()]
        const first = points[0]
        const second = points[1]
        dragRef.current = null
        panRef.current = null
        if (first && second) {
          pinchRef.current = {
            startDist: Math.max(1, Math.hypot(first.x - second.x, first.y - second.y)),
            startZoom: zoomRef.current,
          }
        }
        event.preventDefault()
        return
      }
      if (touchPointsRef.current.size > 2) return
    }
    if (event.button !== 0 && event.pointerType === 'mouse') return
    if (pinchRef.current) return
    const canvas = event.currentTarget
    const rect = canvas.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    const geometry = computeGeometry(docRef.current)
    const pointX = ((event.clientX - rect.left) / rect.width) * geometry.width
    const pointY = ((event.clientY - rect.top) / rect.height) * geometry.height
    const hit = hitTestSelection(docRef.current, geometry, pointX, pointY)
    if (!hit) {
      setSelection(null)
      const viewport = viewportRef.current
      if (zoomRef.current > ZOOM_MIN && viewport) {
        panRef.current = {
          startX: event.clientX,
          startY: event.clientY,
          scrollLeft: viewport.scrollLeft,
          scrollTop: viewport.scrollTop,
        }
        try {
          canvas.setPointerCapture(event.pointerId)
        } catch {
          // Geser tetap jalan selama kursor di atas kanvas.
        }
        event.preventDefault()
      }
      return
    }
    setSelection(hit)
    const source =
      hit.type === 'sticker'
        ? docRef.current.stickers.find((item) => item.id === hit.id)
        : docRef.current.textItems.find((item) => item.id === hit.id)
    if (!source) return
    dragRef.current = {
      before: docRef.current,
      type: hit.type,
      id: hit.id,
      startX: event.clientX,
      startY: event.clientY,
      origX: source.x,
      origY: source.y,
      moved: false,
    }
    try {
      canvas.setPointerCapture(event.pointerId)
    } catch {
      // Pointer capture tidak wajib; tanpa itu drag tetap jalan selama kursor di kanvas.
    }
    event.preventDefault()
  }

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>): void => {
    if (event.pointerType === 'touch' && touchPointsRef.current.has(event.pointerId)) {
      touchPointsRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    }
    const pinch = pinchRef.current
    if (pinch) {
      if (touchPointsRef.current.size >= 2) {
        const points = [...touchPointsRef.current.values()]
        const first = points[0]
        const second = points[1]
        if (first && second) {
          const distance = Math.max(1, Math.hypot(first.x - second.x, first.y - second.y))
          event.preventDefault()
          zoomTo(pinch.startZoom * (distance / pinch.startDist))
        }
      }
      return
    }
    const pan = panRef.current
    if (pan) {
      const viewport = viewportRef.current
      if (viewport) {
        viewport.scrollLeft = pan.scrollLeft - (event.clientX - pan.startX)
        viewport.scrollTop = pan.scrollTop - (event.clientY - pan.startY)
      }
      return
    }
    const drag = dragRef.current
    if (!drag) return
    const rect = event.currentTarget.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    if (
      !drag.moved &&
      Math.abs(event.clientX - drag.startX) + Math.abs(event.clientY - drag.startY) < 3
    ) {
      return
    }
    drag.moved = true
    const dx = (event.clientX - drag.startX) / rect.width
    const dy = (event.clientY - drag.startY) / rect.height
    const nextX = clamp(drag.origX + dx, 0.02, 0.98)
    const nextY = clamp(drag.origY + dy, 0.02, 0.98)
    const base = docRef.current
    const next: EditorDoc =
      drag.type === 'sticker'
        ? {
            ...base,
            stickers: base.stickers.map((item) =>
              item.id === drag.id ? { ...item, x: nextX, y: nextY } : item,
            ),
          }
        : {
            ...base,
            textItems: base.textItems.map((item) =>
              item.id === drag.id ? { ...item, x: nextX, y: nextY } : item,
            ),
          }
    docRef.current = next
    setDoc(next)
  }

  const finishPointer = (event: PointerEvent<HTMLCanvasElement>): void => {
    if (event.pointerType === 'touch') {
      touchPointsRef.current.delete(event.pointerId)
      if (touchPointsRef.current.size < 2) pinchRef.current = null
    }
    if (panRef.current) {
      panRef.current = null
      try {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId)
        }
      } catch {
        // abaikan
      }
      return
    }
    const drag = dragRef.current
    if (!drag) return
    dragRef.current = null
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }
    } catch {
      // abaikan
    }
    if (drag.moved && docRef.current !== drag.before) {
      pastRef.current.push(drag.before)
      if (pastRef.current.length > 40) pastRef.current.shift()
      futureRef.current = []
      lastCoalesceRef.current = null
      syncHistory()
    }
  }

  const handleBackgroundUpload = useCallback(
    async (file: File): Promise<void> => {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        setToast('File harus berupa gambar JPG, PNG, atau WebP.')
        return
      }
      if (file.size > 8 * 1024 * 1024) {
        setToast('Ukuran gambar maksimal 8 MB.')
        return
      }
      try {
        const dataUrl = await downscaleBackground(file)
        commit((prev) => ({
          ...prev,
          customBackground: dataUrl,
          backgroundMode: 'custom',
        }))
      } catch (error) {
        setToast(error instanceof Error ? error.message : 'Gagal memuat gambar latar.')
      }
    },
    [commit],
  )

  const handleCustomStickerUpload = useCallback(
    async (file: File): Promise<void> => {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
        setToast('File harus berupa gambar PNG, JPG, atau WebP.')
        return
      }
      if (file.size > 2 * 1024 * 1024) {
        setToast('Ukuran gambar maksimal 2 MB.')
        return
      }
      try {
        const dataUrl = await downscaleSticker(file)
        const id = newLocalId('sticker')
        const count = docRef.current.stickers.length
        const x = clamp(0.5 + ((count % 3) - 1) * 0.05, 0.15, 0.85)
        const y = clamp(0.5 + ((Math.floor(count / 3) % 3) - 1) * 0.05, 0.15, 0.85)
        commit((prev) => ({
          ...prev,
          stickers: [
            ...prev.stickers,
            {
              id,
              stickerId: `custom-${id}`,
              src: dataUrl,
              x,
              y,
              size: 0.3,
              rotation: 0,
              opacity: 1,
            },
          ],
        }))
        setSelection({ type: 'sticker', id })
        setStep('stiker')
      } catch (error) {
        setToast(error instanceof Error ? error.message : 'Gagal memuat stiker.')
      }
    },
    [commit],
  )

  const actions: EditorActions = useMemo(
    () => ({
      setLayout: (layoutId) => {
        if (!isLayoutId(layoutId)) return
        commit((prev) => (prev.layoutId === layoutId ? prev : { ...prev, layoutId }))
      },
      chooseTemplate: (templateId) => {
        const template = templateId ? getTemplate(templateId) : null
        const valid = template && isTemplateCompatible(template, docRef.current.layoutId)
        commit((prev) => {
          if (!template || !valid) {
            return {
              ...prev,
              templateId: null,
              textItems: [],
              backgroundMode: 'custom',
            }
          }
          return {
            ...prev,
            templateId: template.id,
            accent: template.accent,
            textItems: textItemsFromTemplate(template.texts),
            customBackground: null,
            backgroundMode: 'template',
          }
        })
        setSelection(null)
        if (template && valid) {
          setRecentTemplates(pushRecentTemplate(template.id))
        }
      },
      setAccent: (color) => commit((prev) => ({ ...prev, accent: color })),
      setBackground: (backgroundId) =>
        commit((prev) => ({
          ...prev,
          backgroundId,
          customBackground: null,
          backgroundMode: 'custom',
        })),
      setBackdrop: (backdropId) =>
        commit((prev) => ({
          ...prev,
          backdropId: getBackdrop(backdropId) ? backdropId : null,
        })),
      uploadBackground: (file) => {
        void handleBackgroundUpload(file)
      },
      clearCustomBackground: () =>
        commit((prev) => ({
          ...prev,
          customBackground: null,
          backgroundMode: 'template',
        })),
      useTemplateBackground: () =>
        commit((prev) => ({
          ...prev,
          customBackground: null,
          backgroundMode: 'template',
        })),
      setBorder: (borderId) => commit((prev) => ({ ...prev, borderId })),
      setFilter: (filterId) => commit((prev) => ({ ...prev, filterId })),
      setFilterAdjust: (key: keyof FilterAdjust, value: number) =>
        commit(
          (prev) => ({ ...prev, filterAdjust: { ...prev.filterAdjust, [key]: value } }),
          `filter-${key}`,
        ),
      resetFilterAdjust: () =>
        commit((prev) => ({
          ...prev,
          filterAdjust: {
            brightness: 0,
            contrast: 0,
            saturation: 0,
            temperature: 0,
            vignette: 0,
          },
        })),
      setCrop: (index, patch: Partial<EditorCrop>, key: string) =>
        commit(
          (prev) => ({
            ...prev,
            crops: {
              ...prev.crops,
              [String(index)]: { ...getCrop(prev, index), ...patch },
            },
          }),
          `${key}-${index}`,
        ),
      resetCrop: (index) =>
        commit((prev) => {
          const crops = { ...prev.crops }
          delete crops[String(index)]
          return { ...prev, crops }
        }),
      updateDynamic: (key: keyof EditorDynamicText, value: string) =>
        commit(
          (prev) => ({ ...prev, dynamic: { ...prev.dynamic, [key]: value } }),
          `dynamic-${key}`,
        ),
      updateText: (id, patch, key) =>
        commit(
          (prev) => ({
            ...prev,
            textItems: prev.textItems.map((item) =>
              item.id === id ? { ...item, ...patch } : item,
            ),
          }),
          key,
        ),
      addText: () => {
        const id = newLocalId('text')
        commit((prev) => ({
          ...prev,
          textItems: [
            ...prev.textItems,
            {
              id,
              label: 'Teks tambahan',
              value: 'Tulis sesuatu',
              x: 0.14,
              y: 0.72,
              width: 0.72,
              align: 'center',
              font: 'display',
              size: 0.05,
              weight: 600,
              color: 'ink',
              effect: 'none',
              custom: true,
            },
          ],
        }))
        setSelection({ type: 'text', id })
        setStep('teks')
      },
      removeText: (id) => {
        commit((prev) => ({
          ...prev,
          textItems: prev.textItems.filter((item) => item.id !== id),
        }))
      },
      addSticker: (stickerId) => {
        const id = newLocalId('sticker')
        const count = docRef.current.stickers.length
        const x = clamp(0.5 + ((count % 3) - 1) * 0.05, 0.15, 0.85)
        const y = clamp(0.5 + ((Math.floor(count / 3) % 3) - 1) * 0.05, 0.15, 0.85)
        commit((prev) => ({
          ...prev,
          stickers: [
            ...prev.stickers,
            { id, stickerId, x, y, size: 0.26, rotation: 0, opacity: 1 },
          ],
        }))
        setSelection({ type: 'sticker', id })
      },
      uploadCustomSticker: (file) => {
        void handleCustomStickerUpload(file)
      },
      updateSticker: (id, patch, key) =>
        commit(
          (prev) => ({
            ...prev,
            stickers: prev.stickers.map((item) => (item.id === id ? { ...item, ...patch } : item)),
          }),
          key,
        ),
      duplicateSticker: (id) => {
        const original = docRef.current.stickers.find((item) => item.id === id)
        if (!original) return
        const newId = newLocalId('sticker')
        commit((prev) => ({
          ...prev,
          stickers: [
            ...prev.stickers,
            {
              ...original,
              id: newId,
              x: clamp(original.x + 0.04, 0.05, 0.95),
              y: clamp(original.y + 0.04, 0.05, 0.95),
            },
          ],
        }))
        setSelection({ type: 'sticker', id: newId })
      },
      removeSticker: (id) => {
        commit((prev) => ({
          ...prev,
          stickers: prev.stickers.filter((item) => item.id !== id),
        }))
        setSelection((current) =>
          current?.type === 'sticker' && current.id === id ? null : current,
        )
      },
    }),
    [commit, handleBackgroundUpload, handleCustomStickerUpload],
  )

  const selectedSticker =
    selection?.type === 'sticker'
      ? (doc.stickers.find((item) => item.id === selection.id) ?? null)
      : null
  const selectedText =
    selection?.type === 'text'
      ? (doc.textItems.find((item) => item.id === selection.id) ?? null)
      : null
  const stickerDef =
    selectedSticker && !selectedSticker.src ? getSticker(selectedSticker.stickerId) : null

  const handleReset = (): void => {
    const base = initialDocRef.current
    commit((prev) => ({ ...base, dynamic: prev.dynamic }))
    setSelection(null)
    zoomTo(ZOOM_MIN)
  }

  const stepIndex = Math.max(
    0,
    EDITOR_STEPS.findIndex((item) => item.id === step),
  )
  const isLastStep = stepIndex === EDITOR_STEPS.length - 1
  const nextLabel = isLastStep
    ? 'Lanjut ke ekspor'
    : `Lanjut ke ${EDITOR_STEPS[stepIndex + 1]?.label ?? 'berikutnya'}`
  const goPrev = (): void => {
    const prev = EDITOR_STEPS[stepIndex - 1]
    if (prev) setStep(prev.id)
  }
  const handleNext = (): void => {
    if (isLastStep) {
      setExportOpen(true)
      return
    }
    const next = EDITOR_STEPS[stepIndex + 1]
    if (next) setStep(next.id)
  }

  const layoutDef = getLayoutById(doc.layoutId)
  const fitScale =
    stageSize.width > 0 && stageSize.height > 0
      ? Math.min(stageSize.width / layoutDef.canvasWidth, stageSize.height / layoutDef.canvasHeight)
      : 0
  const displayWidth =
    fitScale > 0 ? Math.max(1, Math.round(layoutDef.canvasWidth * fitScale * zoom)) : null
  const displayHeight =
    fitScale > 0 ? Math.max(1, Math.round(layoutDef.canvasHeight * fitScale * zoom)) : null
  const zoomPercent = Math.round(zoom * 100)

  const zoomControls = (
    <div
      role="group"
      aria-label="Zoom pratinjau"
      className="flex items-center gap-0.5 rounded-md border border-ed-line-strong bg-ed-panel p-0.5"
    >
      <button
        type="button"
        aria-label="Perkecil pratinjau"
        title="Perkecil"
        disabled={zoom <= ZOOM_MIN + 0.001}
        onClick={() => zoomTo(zoomRef.current - ZOOM_STEP)}
        className={ZOOM_BTN}
      >
        <Minus size={18} strokeWidth={1.5} aria-hidden="true" />
      </button>
      <span
        aria-live="polite"
        className="min-w-9 text-center text-xs font-semibold tabular-nums text-ed-text"
      >
        <span className="sr-only">Zoom </span>
        {zoomPercent}%
      </span>
      <button
        type="button"
        aria-label="Perbesar pratinjau"
        title="Perbesar"
        disabled={zoom >= ZOOM_MAX - 0.001}
        onClick={() => zoomTo(zoomRef.current + ZOOM_STEP)}
        className={ZOOM_BTN}
      >
        <Plus size={18} strokeWidth={1.5} aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Pas layar"
        title="Pas layar"
        disabled={zoom <= ZOOM_MIN + 0.001}
        onClick={() => zoomTo(ZOOM_MIN)}
        className={ZOOM_BTN}
      >
        <Maximize2 size={17} strokeWidth={1.5} aria-hidden="true" />
      </button>
    </div>
  )

  return (
    <section
      className="editor-workspace flex h-[calc(100dvh-4rem)] flex-col overflow-hidden pt-3 pb-0 sm:pt-4 lg:h-[calc(100vh-4rem)] lg:py-5"
      aria-labelledby="editor-heading"
    >
      <div className="mx-auto flex min-h-0 w-full max-w-[1320px] flex-1 flex-col px-4 sm:px-6">
        <div className="flex items-center justify-between gap-2 sm:flex-wrap sm:items-start sm:gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-1 sm:block">
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                className="-ml-2 inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2 text-[13px] font-semibold text-ed-muted-2 transition-colors hover:bg-ed-hover hover:text-ed-text sm:-ml-3 sm:mb-1 sm:px-3"
              >
                <ArrowLeft size={18} strokeWidth={1.5} aria-hidden="true" />
                <span className="sm:hidden">Kembali</span>
                <span className="hidden sm:inline">{backLabel}</span>
              </button>
            ) : null}
            <div className="min-w-0 flex-1 sm:block">
              <p className="hidden text-[11px] font-semibold uppercase tracking-[0.16em] text-ed-highlight sm:block">
                {headerEyebrow}
              </p>
              <h1
                id="editor-heading"
                className="truncate text-[15px] font-semibold leading-tight text-ed-text sm:mt-1 sm:font-display sm:text-2xl lg:text-3xl"
              >
                {headerTitle}
              </h1>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <div className="hidden items-center gap-1.5 lg:flex">
              <button
                type="button"
                aria-label="Batalkan perubahan terakhir"
                title="Batalkan (Ctrl+Z)"
                disabled={!history.canUndo}
                onClick={undo}
                className={ICON_BTN}
              >
                <Undo2 size={18} strokeWidth={1.5} aria-hidden="true" />
                <span className="hidden sm:inline">Urungkan</span>
              </button>
              <button
                type="button"
                aria-label="Ulangi perubahan"
                title="Ulangi (Ctrl+Shift+Z)"
                disabled={!history.canRedo}
                onClick={redo}
                className={ICON_BTN}
              >
                <Redo2 size={18} strokeWidth={1.5} aria-hidden="true" />
                <span className="hidden sm:inline">Ulangi</span>
              </button>
              <button type="button" onClick={handleReset} className={ICON_BTN}>
                <RotateCcw size={17} strokeWidth={1.5} aria-hidden="true" />
                Reset
              </button>
            </div>
            <button
              type="button"
              onClick={() => setExportOpen(true)}
              className="inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-[#ff6b5e] px-4 text-[13px] font-semibold text-ed-on-accent transition-colors hover:bg-[#ff7d72]"
            >
              <Download size={18} strokeWidth={1.5} aria-hidden="true" />
              Ekspor
            </button>
          </div>
        </div>

        <nav aria-label="Langkah editor" className="mt-5 hidden shrink-0 lg:block">
          <ol className="flex gap-1.5 overflow-x-auto pb-1.5">
            {EDITOR_STEPS.map((item, index) => {
              const active = step === item.id
              return (
                <li key={item.id} className="shrink-0">
                  <button
                    type="button"
                    aria-current={active ? 'step' : undefined}
                    onClick={() => setStep(item.id)}
                    className={`inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-pill border px-3 text-[13px] font-semibold transition-colors ${
                      active
                        ? 'border-ed-accent-line bg-[#ff6b5e] text-ed-on-accent'
                        : 'border-ed-line-strong bg-ed-fill text-ed-muted-2 hover:border-ed-text hover:bg-ed-hover hover:text-ed-text'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums ${
                        active ? 'bg-[#1f1b2d] text-[#fff8f0]' : 'bg-ed-hover text-ed-text'
                      }`}
                    >
                      {index + 1}
                    </span>
                    {item.label}
                  </button>
                </li>
              )
            })}
          </ol>
        </nav>

        <div className="mt-3 flex min-h-0 flex-1 flex-col gap-3 lg:mt-5 lg:grid lg:grid-cols-[minmax(0,1fr)_390px] lg:grid-rows-[minmax(0,1fr)] lg:gap-5 xl:grid-cols-[minmax(0,1fr)_430px]">
          <div
            className={`flex min-h-0 min-w-0 flex-1 flex-col lg:pb-0 ${
              mobilePanelOpen ? 'pb-[43dvh]' : 'pb-[84px]'
            }`}
          >
            <div className="relative flex min-h-0 flex-1 flex-col">
              <div
                ref={viewportRef}
                className="relative min-h-0 flex-1 overflow-auto overscroll-contain rounded-lg border border-ed-line bg-ed-stage p-3 sm:p-5"
              >
                <div className="flex min-h-full min-w-full">
                  <div
                    className="m-auto shrink-0"
                    style={
                      displayWidth && displayHeight
                        ? { width: displayWidth, height: displayHeight }
                        : undefined
                    }
                  >
                    <canvas
                      ref={canvasRef}
                      onPointerDown={handlePointerDown}
                      onPointerMove={handlePointerMove}
                      onPointerUp={finishPointer}
                      onPointerCancel={finishPointer}
                      role="img"
                      aria-label="Pratinjau hasil photobooth. Pilih stiker atau teks di kanvas lalu geser untuk memindahkannya. Gunakan tombol zoom di dekat pratinjau untuk memperbesar tampilan."
                      className={`block touch-none select-none rounded-md shadow-[0_20px_50px_-20px_rgba(0,0,0,0.85)] ${
                        displayWidth && displayHeight
                          ? 'h-full w-full'
                          : 'h-auto max-h-[50vh] w-auto max-w-full lg:max-h-full'
                      }`}
                    />
                  </div>
                </div>
              </div>
              {backdropState === 'loading' && backdropKey ? (
                <span
                  role="status"
                  className="pointer-events-none absolute left-3 top-3 z-20 inline-flex max-w-[calc(100%-80px)] items-center gap-2 rounded-pill border border-ed-line bg-ed-panel/95 px-2.5 py-1.5 text-[11px] font-medium text-ed-text shadow-sticker sm:left-4 sm:top-4 sm:px-3 sm:text-xs"
                >
                  <span
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-ed-focus border-t-transparent motion-reduce:animate-none"
                  />
                  <span className="sm:hidden">Memproses latar</span>
                  <span className="hidden sm:inline">Memproses latar pas foto</span>
                </span>
              ) : null}
              <div className="mt-2 hidden shrink-0 items-center justify-between gap-2 lg:flex">
                <p className="text-xs leading-relaxed text-ed-muted">
                  Gulir sambil menekan Ctrl untuk zoom, atau cubit di layar sentuh.
                </p>
                {zoomControls}
              </div>
            </div>

            <div className="mt-2 flex shrink-0 items-center justify-between gap-2 lg:hidden">
              <div
                role="group"
                aria-label="Riwayat perubahan"
                className="flex items-center gap-0.5 rounded-md border border-ed-line-strong bg-ed-panel p-0.5"
              >
                <button
                  type="button"
                  aria-label="Batalkan perubahan terakhir"
                  title="Batalkan"
                  disabled={!history.canUndo}
                  onClick={undo}
                  className={QUICK_BTN}
                >
                  <Undo2 size={18} strokeWidth={1.5} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Ulangi perubahan"
                  title="Ulangi"
                  disabled={!history.canRedo}
                  onClick={redo}
                  className={QUICK_BTN}
                >
                  <Redo2 size={18} strokeWidth={1.5} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Reset semua perubahan"
                  title="Reset semua perubahan"
                  onClick={handleReset}
                  className={QUICK_BTN}
                >
                  <RotateCcw size={18} strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
              {zoomControls}
            </div>

            {selectedSticker || selectedText ? (
              <div className="mt-2 flex items-center gap-2 overflow-x-auto rounded-md border border-ed-line bg-ed-panel px-3 py-2 lg:mt-3 lg:flex-wrap lg:overflow-visible">
                {selectedSticker ? (
                  <>
                    <span className="flex shrink-0 items-center gap-2 text-xs font-semibold text-ed-text">
                      {selectedSticker.src ? (
                        <img
                          src={selectedSticker.src}
                          alt=""
                          className="h-6 w-6 rounded-sm object-contain"
                        />
                      ) : stickerDef ? (
                        <StickerThumb stickerId={stickerDef.id} size={24} />
                      ) : null}
                      {stickerDef?.name ?? 'Stiker unggahan'}
                    </span>
                    <div className="ml-auto flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        aria-label="Kecilkan stiker"
                        title="Kecilkan"
                        onClick={() =>
                          actions.updateSticker(
                            selectedSticker.id,
                            { size: clamp(selectedSticker.size - 0.03, 0.08, 0.6) },
                            `quick-size-${selectedSticker.id}`,
                          )
                        }
                        className={QUICK_BTN}
                      >
                        <Minus size={18} strokeWidth={1.5} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label="Besarkan stiker"
                        title="Besarkan"
                        onClick={() =>
                          actions.updateSticker(
                            selectedSticker.id,
                            { size: clamp(selectedSticker.size + 0.03, 0.08, 0.6) },
                            `quick-size-${selectedSticker.id}`,
                          )
                        }
                        className={QUICK_BTN}
                      >
                        <Plus size={18} strokeWidth={1.5} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label="Putar stiker ke kiri 15 derajat"
                        title="Putar kiri (tombol [)"
                        onClick={() =>
                          actions.updateSticker(
                            selectedSticker.id,
                            { rotation: selectedSticker.rotation - 15 },
                            `quick-rot-${selectedSticker.id}`,
                          )
                        }
                        className={QUICK_BTN}
                      >
                        <RotateCcw size={18} strokeWidth={1.5} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label="Putar stiker ke kanan 15 derajat"
                        title="Putar kanan (tombol ])"
                        onClick={() =>
                          actions.updateSticker(
                            selectedSticker.id,
                            { rotation: selectedSticker.rotation + 15 },
                            `quick-rot-${selectedSticker.id}`,
                          )
                        }
                        className={QUICK_BTN}
                      >
                        <RotateCw size={18} strokeWidth={1.5} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label="Duplikat stiker"
                        title="Duplikat"
                        onClick={() => actions.duplicateSticker(selectedSticker.id)}
                        className={QUICK_BTN}
                      >
                        <Copy size={18} strokeWidth={1.5} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label="Hapus stiker"
                        title="Hapus (Delete)"
                        onClick={() => actions.removeSticker(selectedSticker.id)}
                        className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-md border border-ed-danger text-ed-danger-text transition-colors hover:bg-ed-danger/15"
                      >
                        <Trash2 size={18} strokeWidth={1.5} aria-hidden="true" />
                      </button>
                    </div>
                  </>
                ) : selectedText ? (
                  <>
                    <span className="shrink-0 text-xs font-semibold text-ed-text">
                      Teks terpilih: {selectedText.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => actions.removeText(selectedText.id)}
                      className="ml-auto inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-ed-danger px-3 text-xs font-semibold text-ed-danger-text transition-colors hover:bg-ed-danger/15"
                    >
                      <Trash2 size={16} strokeWidth={1.5} aria-hidden="true" />
                      Hapus teks
                    </button>
                  </>
                ) : null}
              </div>
            ) : null}

            {photos.length > 0 ? (
              <div
                className={`mt-2 items-center gap-2.5 lg:mt-3 lg:flex ${
                  step === 'potongan' ? (mobilePanelOpen ? 'hidden' : 'flex') : 'hidden'
                }`}
              >
                <span className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.12em] text-ed-muted">
                  Jepretan
                </span>
                <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto pb-1">
                  {photos.map((photo, index) => {
                    const active = step === 'potongan' && cropIndex === index
                    return (
                      <button
                        key={index}
                        type="button"
                        aria-label={`Atur potongan foto ${index + 1}`}
                        aria-pressed={active}
                        onClick={() => {
                          setCropIndex(index)
                          setStep('potongan')
                        }}
                        className={`relative h-12 w-12 shrink-0 cursor-pointer overflow-hidden rounded-md border-2 bg-ed-stage transition-colors sm:h-14 sm:w-14 ${
                          active
                            ? 'border-ed-accent-line'
                            : 'border-ed-line-strong hover:border-ed-text'
                        }`}
                      >
                        {photo ? (
                          <img src={photo} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center text-[11px] text-ed-muted">
                            {index + 1}
                          </span>
                        )}
                        <span
                          aria-hidden="true"
                          className="absolute bottom-0.5 left-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#1f1b2d]/85 px-1 text-[10px] font-semibold tabular-nums text-[#fff8f0]"
                        >
                          {index + 1}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : null}

            <div className="mt-3 hidden flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-ed-muted lg:flex">
              <p>
                Geser stiker atau teks langsung di kanvas. Tombol panah untuk menggeser, [ dan ]
                untuk memutar, Delete untuk menghapus. Perbesar pratinjau lewat tombol zoom atau
                cubit layar sentuh.
              </p>
              <p>Perubahan tersimpan otomatis di browser ini.</p>
            </div>
          </div>

          <aside
            className={`fixed inset-x-0 bottom-0 z-30 flex flex-col lg:static lg:inset-auto lg:z-auto lg:h-auto lg:min-h-0 lg:min-w-0 ${
              mobilePanelOpen ? 'h-[min(39dvh,350px)]' : ''
            }`}
          >
            <button
              ref={mobileTriggerRef}
              type="button"
              onClick={() => setMobilePanelOpen(true)}
              aria-expanded={mobilePanelOpen}
              aria-controls="editor-sheet"
              className={`w-full cursor-pointer rounded-t-lg border-x border-t border-ed-line bg-ed-panel px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 text-left shadow-[0_-18px_40px_-24px_rgba(0,0,0,0.75)] ${
                mobilePanelOpen ? 'hidden' : 'block'
              } lg:hidden`}
            >
              <span
                aria-hidden="true"
                className="mx-auto mb-2 block h-1 w-9 rounded-pill bg-ed-line-strong"
              />
              <span className="flex items-center gap-3">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ed-highlight">
                    Langkah {stepIndex + 1} dari {EDITOR_STEPS.length}
                  </span>
                  <span className="truncate font-display text-lg font-semibold leading-tight text-ed-text">
                    {EDITOR_STEPS[stepIndex]?.title}
                  </span>
                </span>
                <span className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-md bg-[#ff6b5e] px-4 text-[13px] font-semibold text-ed-on-accent">
                  Atur foto
                  <ChevronUp size={18} strokeWidth={1.5} aria-hidden="true" />
                </span>
              </span>
            </button>

            <div
              id="editor-sheet"
              role="region"
              aria-label="Pengaturan foto"
              className={`min-h-0 flex-1 flex-col overflow-hidden rounded-t-lg border-x border-t border-ed-line bg-ed-panel shadow-[0_-18px_44px_-26px_rgba(0,0,0,0.8)] motion-safe:animate-[bb-sheet-up_200ms_cubic-bezier(0.2,0.8,0.2,1)] lg:flex lg:rounded-none lg:border-0 lg:bg-transparent lg:shadow-none lg:animate-none ${
                mobilePanelOpen ? 'flex' : 'hidden'
              }`}
            >
              <div className="flex shrink-0 items-center gap-1.5 border-b border-ed-line px-2 py-2 lg:hidden">
                <div
                  role="group"
                  aria-label="Pilih langkah editor"
                  className="flex min-w-0 flex-1 gap-1 overflow-x-auto"
                >
                  {EDITOR_STEPS.map((item) => {
                    const active = step === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-current={active ? 'step' : undefined}
                        onClick={() => setStep(item.id)}
                        className={`inline-flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-pill border px-3.5 text-[12px] font-semibold transition-colors ${
                          active
                            ? 'border-ed-accent-line bg-[#ff6b5e] text-ed-on-accent'
                            : 'border-ed-line-strong bg-ed-fill text-ed-muted-2 hover:border-ed-text hover:bg-ed-hover hover:text-ed-text'
                        }`}
                      >
                        {item.label}
                      </button>
                    )
                  })}
                </div>
                <button
                  ref={mobileCloseRef}
                  type="button"
                  aria-label="Tutup panel, perbesar pratinjau"
                  title="Tutup panel"
                  onClick={closeMobilePanel}
                  className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md border border-ed-line-strong text-ed-text transition-colors hover:bg-ed-hover"
                >
                  <ChevronDown size={18} strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
              <div className="min-h-0 flex-1">
                <EditorPanel
                  embedded={mobilePanelOpen}
                  layoutId={activeLayoutId}
                  doc={doc}
                  step={step}
                  selection={selection}
                  photos={photos}
                  cropIndex={Math.min(cropIndex, Math.max(0, photos.length - 1))}
                  onCropIndexChange={setCropIndex}
                  onSelect={setSelection}
                  recentTemplates={recentTemplates}
                  backdropState={backdropState}
                  actions={actions}
                  onPrev={goPrev}
                  onNext={handleNext}
                  nextLabel={nextLabel}
                  nextIcon={
                    isLastStep ? (
                      <Download size={17} strokeWidth={1.5} aria-hidden="true" />
                    ) : undefined
                  }
                  isFirst={stepIndex === 0}
                />
              </div>
            </div>
          </aside>
        </div>
      </div>

      <ExportDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        doc={doc}
        photos={photos}
        roomCode={roomCode}
      />

      {toast ? (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 z-40 max-w-[92vw] -translate-x-1/2 rounded-md border border-ed-line-strong bg-ed-panel px-4 py-2.5 text-sm font-medium text-ed-text shadow-sticker"
        >
          {toast}
        </div>
      ) : null}
    </section>
  )
}
