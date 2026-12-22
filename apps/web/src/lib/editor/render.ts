import {
  LIMITS,
  getLayoutById,
  getLayoutGeometry,
  type CellRect,
  type LayoutDef,
} from '@barengbooth/shared'
import {
  FILTER_PRESETS,
  getBackground,
  getSticker,
  getTemplate,
  isTemplateCompatible,
} from './catalog'
import {
  heartPath,
  paintBarcode,
  paintBear,
  paintBow,
  paintBunny,
  paintButterfly,
  paintChampagne,
  paintCherry,
  paintCloud,
  paintConfetti,
  paintCrown,
  paintDaisy,
  paintFirework,
  paintFlower,
  paintGift,
  paintHeart,
  paintKitty,
  paintLace,
  paintNote,
  paintOrnament,
  paintPattern,
  paintPaw,
  paintPearl,
  paintPine,
  paintRainbow,
  paintSmile,
  paintSnowflake,
  paintSnowman,
  paintSparkle,
  paintStar,
  paintStrawberry,
  paintTree,
} from './frameArt'
import {
  PALETTE,
  type SlotNumbersSpec,
  type SlotShape,
  type TemplateColorToken,
  type TemplateDecoration,
  type TemplateSpec,
} from './frameTypes'
import {
  clamp,
  type EditorColorToken,
  type EditorCrop,
  type EditorDoc,
  type EditorFont,
  type EditorSelection,
  type EditorStickerItem,
  type EditorTextItem,
} from './types'

const TAU = Math.PI * 2
const DISPLAY_FONT = '"Fraunces Variable", "Fraunces", Georgia, serif'
const SANS_FONT = '"Plus Jakarta Sans Variable", "Plus Jakarta Sans", system-ui, sans-serif'
const SCRIPT_FONT = '"Caveat Variable", "Caveat", cursive'
const RETRO_FONT = '"Bungee", "Plus Jakarta Sans Variable", sans-serif'

export interface ResolvedGeometry {
  layout: LayoutDef
  template: TemplateSpec | null
  width: number
  height: number
  minDim: number
  paper: { x: number; y: number; width: number; height: number; radius: number } | null
  cells: readonly CellRect[]
  cellRadius: number
  slotShape: SlotShape
  slotTilt: number
  slotFrameColor: string | null
  slotNumbers: SlotNumbersSpec | null
  innerBorder: { width: number; color: string } | null
}

export function computeGeometry(doc: EditorDoc): ResolvedGeometry {
  const layout = getLayoutById(doc.layoutId)
  const templateRaw = getTemplate(doc.templateId)
  const template = templateRaw && isTemplateCompatible(templateRaw, layout.id) ? templateRaw : null
  const width = layout.canvasWidth
  const height = layout.canvasHeight
  const minDim = Math.min(width, height)

  if (!template) {
    return {
      layout,
      template: null,
      width,
      height,
      minDim,
      paper: null,
      cells: getLayoutGeometry(layout.id).cells,
      cellRadius: 10,
      slotShape: 'rect',
      slotTilt: 0,
      slotFrameColor: null,
      slotNumbers: null,
      innerBorder: null,
    }
  }

  const inset = minDim * 0.02
  const paper = {
    x: inset,
    y: inset,
    width: width - inset * 2,
    height: height - inset * 2,
    radius: template.paper.radius * minDim,
  }
  const padX = template.slots.paddingX * paper.width
  const padTop = template.slots.paddingTop * paper.height
  const padBottom = template.slots.paddingBottom * paper.height
  const gap = template.slots.gap * minDim
  const usableWidth = paper.width - padX * 2
  const usableHeight = paper.height - padTop - padBottom
  const cellWidth = (usableWidth - gap * (layout.cols - 1)) / layout.cols
  const cellHeight = (usableHeight - gap * (layout.rows - 1)) / layout.rows
  const cells: CellRect[] = []
  for (let row = 0; row < layout.rows; row += 1) {
    for (let col = 0; col < layout.cols; col += 1) {
      cells.push({
        index: row * layout.cols + col,
        x: paper.x + padX + col * (cellWidth + gap),
        y: paper.y + padTop + row * (cellHeight + gap),
        width: cellWidth,
        height: cellHeight,
      })
    }
  }

  return {
    layout,
    template,
    width,
    height,
    minDim,
    paper,
    cells,
    cellRadius: template.slots.radius * minDim,
    slotShape: template.slots.shape ?? 'rect',
    slotTilt: template.slots.tilt ?? 0,
    slotFrameColor: template.slots.frameColor ?? null,
    slotNumbers: template.slotNumbers ?? null,
    innerBorder: template.slots.innerBorder
      ? {
          width: template.slots.innerBorder.width * minDim,
          color: resolveColor(template.slots.innerBorder.color, doc.accent),
        }
      : null,
  }
}

export function resolveColor(token: EditorColorToken, accent: string): string {
  switch (token as TemplateColorToken) {
    case 'accent':
      return accent
    case 'ink':
      return PALETTE.ink
    case 'paper':
      return PALETTE.paper
    case 'paper-deep':
      return PALETTE.paperDeep
    case 'sun':
      return PALETTE.sun
    case 'coral':
      return PALETTE.coral
    case 'coral-deep':
      return PALETTE.coralDeep
    case 'mint':
      return PALETTE.mint
    case 'mint-deep':
      return PALETTE.mintDeep
    case 'sky':
      return PALETTE.sky
    case 'muted':
      return PALETTE.inkSoft
    case 'white':
      return '#ffffff'
    case 'pink':
      return PALETTE.pink
    case 'lavender':
      return PALETTE.lavender
    case 'brown':
      return PALETTE.brown
    case 'cream':
      return PALETTE.cream
    default:
      return accent
  }
}

const DYNAMIC_PATTERN = /\{\{\s*(names|date|room|title)\s*\}\}/g

export function resolveTextValue(value: string, doc: EditorDoc): string {
  return value.replace(DYNAMIC_PATTERN, (_match, key: string) => {
    switch (key) {
      case 'names':
        return doc.dynamic.names
      case 'date':
        return doc.dynamic.date
      case 'room':
        return doc.dynamic.room
      case 'title':
        return doc.dynamic.title
      default:
        return ''
    }
  })
}

let measureContext: CanvasRenderingContext2D | null = null

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (measureContext) return measureContext
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  measureContext = canvas.getContext('2d')
  return measureContext
}

function fontFamily(font: EditorFont): string {
  switch (font) {
    case 'display':
      return DISPLAY_FONT
    case 'script':
      return SCRIPT_FONT
    case 'retro':
      return RETRO_FONT
    default:
      return SANS_FONT
  }
}

function fontString(item: EditorTextItem, fontPx: number): string {
  const weight = item.font === 'retro' ? 400 : item.weight
  return `${weight} ${fontPx}px ${fontFamily(item.font)}`
}

function normalizeText(value: string, item: EditorTextItem): string {
  return item.uppercase ? value.toUpperCase() : value
}

function measureTracked(ctx: CanvasRenderingContext2D, text: string, trackingPx: number): number {
  if (trackingPx <= 0) return ctx.measureText(text).width
  let total = 0
  for (const char of text) total += ctx.measureText(char).width + trackingPx
  return total - trackingPx
}

function wrapParagraph(
  ctx: CanvasRenderingContext2D,
  paragraph: string,
  maxWidth: number,
  trackingPx: number,
): string[] {
  if (!paragraph.trim()) return ['']
  const words = paragraph.split(/\s+/)
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (current && measureTracked(ctx, candidate, trackingPx) > maxWidth) {
      lines.push(current)
      current = word
    } else {
      current = candidate
    }
  }
  if (current) lines.push(current)
  return lines.length > 0 ? lines : ['']
}

export interface LaidOutText {
  lines: string[]
  fontPx: number
  lineHeight: number
  trackingPx: number
  blockX: number
  blockY: number
  blockWidth: number
  blockHeight: number
  alignX: number
}

export function layoutTextItem(
  ctx: CanvasRenderingContext2D,
  item: EditorTextItem,
  doc: EditorDoc,
  geometry: ResolvedGeometry,
): LaidOutText | null {
  const value = normalizeText(resolveTextValue(item.value, doc), item)
  if (!value.trim()) return null
  const fontPx = Math.max(8, item.size * geometry.minDim)
  const trackingPx = (item.tracking ?? 0) * fontPx
  const blockWidth = item.width * geometry.width
  ctx.font = fontString(item, fontPx)
  const lines = value
    .split('\n')
    .flatMap((paragraph) => wrapParagraph(ctx, paragraph, blockWidth, trackingPx))
  const lineHeight = fontPx * 1.18
  const blockX = item.x * geometry.width
  const blockY = item.y * geometry.height
  const blockHeight = lines.length * lineHeight
  const alignX =
    item.align === 'center'
      ? blockX + blockWidth / 2
      : item.align === 'right'
        ? blockX + blockWidth
        : blockX
  return {
    lines,
    fontPx,
    lineHeight,
    trackingPx,
    blockX,
    blockY,
    blockWidth,
    blockHeight,
    alignX,
  }
}

function drawLineWithPaint(
  ctx: CanvasRenderingContext2D,
  line: string,
  layout: LaidOutText,
  align: EditorTextItem['align'],
  y: number,
  paint: (text: string, x: number, y: number) => void,
): void {
  if (layout.trackingPx <= 0) {
    ctx.textAlign = align
    paint(line, layout.alignX, y)
    return
  }
  const widths: number[] = []
  let total = 0
  for (const char of line) {
    const width = ctx.measureText(char).width
    widths.push(width)
    total += width + layout.trackingPx
  }
  total -= layout.trackingPx
  let cursor =
    align === 'center'
      ? layout.alignX - total / 2
      : align === 'right'
        ? layout.alignX - total
        : layout.blockX
  ctx.textAlign = 'left'
  let index = 0
  for (const char of line) {
    paint(char, cursor, y)
    cursor += (widths[index] ?? 0) + layout.trackingPx
    index += 1
  }
}

function drawTextItem(
  ctx: CanvasRenderingContext2D,
  item: EditorTextItem,
  doc: EditorDoc,
  geometry: ResolvedGeometry,
): void {
  const layout = layoutTextItem(ctx, item, doc, geometry)
  if (!layout) return
  const effect = item.effect ?? 'none'
  const fill = resolveColor(item.color, doc.accent)
  const effectColor = resolveColor(
    item.effectColor ?? (effect === 'shadow' || effect === 'highlight' ? 'sun' : 'white'),
    doc.accent,
  )
  const cx = layout.blockX + layout.blockWidth / 2
  const cy = layout.blockY + layout.blockHeight / 2
  ctx.save()
  ctx.font = fontString(item, layout.fontPx)
  ctx.textBaseline = 'top'
  if (item.rotation) {
    ctx.translate(cx, cy)
    ctx.rotate((item.rotation * Math.PI) / 180)
    ctx.translate(-cx, -cy)
  }

  if (effect === 'highlight') {
    ctx.fillStyle = effectColor
    const padX = layout.fontPx * 0.22
    layout.lines.forEach((line, index) => {
      const lineWidth = measureTracked(ctx, line, layout.trackingPx)
      const lineX =
        item.align === 'center'
          ? layout.alignX - lineWidth / 2
          : item.align === 'right'
            ? layout.alignX - lineWidth
            : layout.blockX
      const rectY = layout.blockY + index * layout.lineHeight + layout.fontPx * 0.03
      const rectH = layout.fontPx * 1.08
      ctx.beginPath()
      ctx.roundRect(lineX - padX, rectY, lineWidth + padX * 2, rectH, layout.fontPx * 0.3)
      ctx.fill()
    })
  }

  const paint = (text: string, x: number, y: number): void => {
    if (effect === 'outline' || effect === 'sticker') {
      ctx.lineJoin = 'round'
      ctx.lineWidth = layout.fontPx * (effect === 'sticker' ? 0.2 : 0.12)
      ctx.strokeStyle = effectColor
      ctx.strokeText(text, x, y)
      if (effect === 'sticker') {
        ctx.lineWidth = layout.fontPx * 0.06
        ctx.strokeStyle = 'rgba(31,27,45,0.28)'
        ctx.strokeText(text, x, y)
      }
      ctx.fillStyle = fill
      ctx.fillText(text, x, y)
      return
    }
    if (effect === 'shadow') {
      ctx.fillStyle = effectColor
      ctx.fillText(text, x + layout.fontPx * 0.075, y + layout.fontPx * 0.08)
      ctx.fillStyle = fill
      ctx.fillText(text, x, y)
      return
    }
    ctx.fillStyle = fill
    ctx.fillText(text, x, y)
  }

  layout.lines.forEach((line, index) => {
    drawLineWithPaint(
      ctx,
      line,
      layout,
      item.align,
      layout.blockY + index * layout.lineHeight,
      paint,
    )
  })
  ctx.restore()
}

function drawDecoration(
  ctx: CanvasRenderingContext2D,
  dec: TemplateDecoration,
  accent: string,
  geometry: ResolvedGeometry,
): void {
  const { width, height, minDim } = geometry
  const color = resolveColor(dec.color, accent)
  const color2 = dec.color2 ? resolveColor(dec.color2, accent) : null
  ctx.save()
  ctx.globalAlpha *= dec.opacity ?? 1
  ctx.fillStyle = color
  ctx.strokeStyle = color

  const canvasScaled =
    dec.type === 'tape' ||
    dec.type === 'stripe' ||
    dec.type === 'rect' ||
    dec.type === 'dots' ||
    dec.type === 'confetti' ||
    dec.type === 'lace' ||
    dec.type === 'barcode'
  const left = dec.x * width
  const top = dec.y * height
  const w = canvasScaled ? dec.w * width : dec.w * minDim
  const h = canvasScaled ? dec.h * height : dec.h * minDim
  const cx = left + w / 2
  const cy = top + h / 2
  const rotation = ((dec.rotation ?? 0) * Math.PI) / 180

  const spin = (): void => {
    ctx.translate(cx, cy)
    ctx.rotate(rotation)
  }

  switch (dec.type) {
    case 'circle': {
      ctx.beginPath()
      ctx.ellipse(cx, cy, w / 2, h / 2, rotation, 0, TAU)
      ctx.fill()
      break
    }
    case 'ring': {
      ctx.beginPath()
      ctx.ellipse(cx, cy, w / 2 - w * 0.04, h / 2 - h * 0.04, 0, 0, TAU)
      ctx.lineWidth = Math.max(1, Math.min(w, h) * 0.09)
      ctx.stroke()
      break
    }
    case 'rect': {
      ctx.translate(cx, cy)
      ctx.rotate(rotation)
      ctx.fillRect(-w / 2, -h / 2, w, h)
      break
    }
    case 'triangle': {
      ctx.translate(cx, cy)
      ctx.rotate(rotation)
      ctx.beginPath()
      ctx.moveTo(0, -h / 2)
      ctx.lineTo(w / 2, h / 2)
      ctx.lineTo(-w / 2, h / 2)
      ctx.closePath()
      ctx.fill()
      break
    }
    case 'star': {
      ctx.translate(cx, cy)
      paintStar(ctx, 0, 0, w, h, color, { rotation: rotation + Math.PI / 2 })
      break
    }
    case 'arc': {
      const radius = Math.min(w, h) / 2
      ctx.beginPath()
      ctx.arc(cx, cy, radius * 0.82, Math.PI * 0.15, Math.PI * 0.85)
      ctx.lineWidth = Math.max(1, radius * 0.18)
      ctx.lineCap = 'round'
      ctx.stroke()
      break
    }
    case 'tape':
    case 'stripe': {
      ctx.translate(cx, cy)
      ctx.rotate(rotation)
      ctx.globalAlpha *= dec.type === 'tape' ? 0.82 : 1
      ctx.fillRect(-w / 2, -h / 2, w, h)
      if (dec.type === 'tape') {
        ctx.globalAlpha *= 0.35
        ctx.strokeStyle = PALETTE.ink
        ctx.lineWidth = Math.max(1, minDim * 0.0025)
        ctx.beginPath()
        ctx.moveTo(-w / 2 + w * 0.12, -h / 2)
        ctx.lineTo(-w / 2 + w * 0.12, h / 2)
        ctx.moveTo(w / 2 - w * 0.12, -h / 2)
        ctx.lineTo(w / 2 - w * 0.12, h / 2)
        ctx.stroke()
      }
      break
    }
    case 'dots': {
      const radius = Math.min(h * 0.3, w * 0.06)
      const count = Math.max(2, Math.floor(w / (radius * 3.4)))
      const step = count > 1 ? (w - radius * 2) / (count - 1) : 0
      for (let index = 0; index < count; index += 1) {
        ctx.beginPath()
        if (dec.rotation) {
          ctx.save()
          ctx.translate(left + radius + index * step, cy)
          ctx.rotate(rotation)
          ctx.roundRect(-radius, -radius, radius * 2, radius * 2, radius * 0.35)
          ctx.fill()
          ctx.restore()
        } else {
          ctx.arc(left + radius + index * step, cy, radius, 0, TAU)
          ctx.fill()
        }
      }
      break
    }
    case 'heart': {
      spin()
      paintHeart(ctx, 0, 0, w, h, color)
      break
    }
    case 'flower': {
      spin()
      paintFlower(ctx, 0, 0, w, h, color, color2 ?? PALETTE.sun)
      break
    }
    case 'daisy': {
      spin()
      paintDaisy(ctx, 0, 0, w, h, color, color2 ?? PALETTE.sun)
      break
    }
    case 'bow': {
      spin()
      paintBow(ctx, 0, 0, w, h, color, color2 ?? PALETTE.sun)
      break
    }
    case 'butterfly': {
      spin()
      paintButterfly(ctx, 0, 0, w, h, color, color2 ?? PALETTE.sun)
      break
    }
    case 'cherry': {
      spin()
      paintCherry(ctx, 0, 0, w, h, color, color2 ?? PALETTE.mint)
      break
    }
    case 'strawberry': {
      spin()
      paintStrawberry(ctx, 0, 0, w, h, color)
      break
    }
    case 'tree': {
      spin()
      paintTree(ctx, 0, 0, w, h, color, color2 ?? PALETTE.sun)
      break
    }
    case 'gift': {
      spin()
      paintGift(ctx, 0, 0, w, h, color, color2 ?? PALETTE.sun)
      break
    }
    case 'snowman': {
      spin()
      paintSnowman(ctx, 0, 0, w, h, color, color2 ?? PALETTE.coral)
      break
    }
    case 'snowflake': {
      spin()
      paintSnowflake(ctx, 0, 0, w, h, color)
      break
    }
    case 'ornament': {
      spin()
      paintOrnament(ctx, 0, 0, w, h, color, color2 ?? PALETTE.sun)
      break
    }
    case 'firework': {
      spin()
      paintFirework(ctx, 0, 0, w, h, color, color2 ?? PALETTE.sun)
      break
    }
    case 'cloud': {
      spin()
      paintCloud(ctx, 0, 0, w, h, color)
      break
    }
    case 'sparkle': {
      spin()
      paintSparkle(ctx, 0, 0, w, h, color)
      break
    }
    case 'rainbow': {
      spin()
      paintRainbow(ctx, 0, 0, w, h)
      break
    }
    case 'crown': {
      spin()
      paintCrown(ctx, 0, 0, w, h, color)
      break
    }
    case 'smile': {
      spin()
      paintSmile(ctx, 0, 0, w, h, color)
      break
    }
    case 'note': {
      spin()
      paintNote(ctx, 0, 0, w, h, color)
      break
    }
    case 'confetti': {
      const palette = [color, color2 ?? PALETTE.sun, PALETTE.mint, PALETTE.sky, PALETTE.lavender]
      paintConfetti(ctx, left, top, w, h, palette, 28)
      break
    }
    case 'lace': {
      paintLace(ctx, left, top, w, h, color)
      break
    }
    case 'pearl': {
      spin()
      paintPearl(ctx, 0, 0, w, h, color)
      break
    }
    case 'barcode': {
      paintBarcode(ctx, left, top, w, h, color)
      break
    }
    case 'pine': {
      spin()
      paintPine(ctx, 0, 0, w, h, color, color2 ?? '#d4af6a')
      break
    }
    case 'champagne': {
      spin()
      paintChampagne(ctx, 0, 0, w, h, color)
      break
    }
    case 'bear': {
      spin()
      paintBear(ctx, 0, 0, w, h, color, color2 ?? '#ff9ec4')
      break
    }
    case 'bunny': {
      spin()
      paintBunny(ctx, 0, 0, w, h, color, color2 ?? '#ffb7c9')
      break
    }
    case 'kitty': {
      spin()
      paintKitty(ctx, 0, 0, w, h, color, color2 ?? '#ff9ec4')
      break
    }
    case 'paw': {
      spin()
      paintPaw(ctx, 0, 0, w, h, color)
      break
    }
  }
  ctx.restore()
}

export function drawBorder(
  ctx: CanvasRenderingContext2D,
  borderId: string,
  geometry: Pick<ResolvedGeometry, 'width' | 'height' | 'minDim'>,
  accent: string,
): void {
  const { width, height, minDim } = geometry
  ctx.save()
  switch (borderId) {
    case 'ink-frame': {
      const inset = minDim * 0.018
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = minDim * 0.012
      ctx.beginPath()
      ctx.roundRect(inset, inset, width - inset * 2, height - inset * 2, minDim * 0.03)
      ctx.stroke()
      break
    }
    case 'double-line': {
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = minDim * 0.006
      ctx.beginPath()
      ctx.roundRect(
        minDim * 0.014,
        minDim * 0.014,
        width - minDim * 0.028,
        height - minDim * 0.028,
        minDim * 0.018,
      )
      ctx.stroke()
      ctx.strokeStyle = accent
      ctx.lineWidth = minDim * 0.006
      ctx.beginPath()
      ctx.roundRect(
        minDim * 0.034,
        minDim * 0.034,
        width - minDim * 0.068,
        height - minDim * 0.068,
        minDim * 0.012,
      )
      ctx.stroke()
      break
    }
    case 'stitch': {
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = minDim * 0.006
      ctx.setLineDash([minDim * 0.022, minDim * 0.018])
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.roundRect(
        minDim * 0.024,
        minDim * 0.024,
        width - minDim * 0.048,
        height - minDim * 0.048,
        minDim * 0.02,
      )
      ctx.stroke()
      break
    }
    case 'film': {
      const barHeight = minDim * 0.05
      ctx.fillStyle = PALETTE.ink
      ctx.fillRect(0, 0, width, barHeight)
      ctx.fillRect(0, height - barHeight, width, barHeight)
      const holeSize = barHeight * 0.46
      const spacing = holeSize * 2.1
      const count = Math.floor((width - holeSize) / spacing)
      const start = (width - (count * spacing + holeSize - (spacing - holeSize))) / 2
      ctx.fillStyle = PALETTE.paper
      for (let index = 0; index < count; index += 1) {
        const x = start + index * spacing
        ctx.beginPath()
        ctx.roundRect(x, barHeight * 0.27, holeSize, holeSize, holeSize * 0.22)
        ctx.fill()
        ctx.beginPath()
        ctx.roundRect(x, height - barHeight * 0.27 - holeSize, holeSize, holeSize, holeSize * 0.22)
        ctx.fill()
      }
      break
    }
    case 'tape': {
      const tw = minDim * 0.17
      const th = minDim * 0.055
      const positions: Array<[number, number, number]> = [
        [minDim * 0.05, minDim * 0.05, -45],
        [width - minDim * 0.05, minDim * 0.05, 45],
        [minDim * 0.05, height - minDim * 0.05, 45],
        [width - minDim * 0.05, height - minDim * 0.05, -45],
      ]
      for (const [px, py, angle] of positions) {
        ctx.save()
        ctx.translate(px, py)
        ctx.rotate((angle * Math.PI) / 180)
        ctx.globalAlpha = 0.88
        ctx.fillStyle = accent
        ctx.fillRect(-tw / 2, -th / 2, tw, th)
        ctx.globalAlpha = 0.3
        ctx.strokeStyle = PALETTE.ink
        ctx.lineWidth = Math.max(1, minDim * 0.002)
        ctx.beginPath()
        ctx.moveTo(-tw / 2 + tw * 0.1, -th / 2)
        ctx.lineTo(-tw / 2 + tw * 0.1, th / 2)
        ctx.moveTo(tw / 2 - tw * 0.1, -th / 2)
        ctx.lineTo(tw / 2 - tw * 0.1, th / 2)
        ctx.stroke()
        ctx.restore()
      }
      break
    }
    case 'confetti': {
      const colors = [PALETTE.coral, PALETTE.sun, PALETTE.mint, PALETTE.sky, accent]
      const margin = minDim * 0.036
      const perimeter = 2 * (width - margin * 2) + 2 * (height - margin * 2)
      let seed = 31
      const rand = () => {
        seed = (seed * 9301 + 49297) % 233280
        return seed / 233280
      }
      const pieces = 56
      for (let index = 0; index < pieces; index += 1) {
        const t = ((index + rand() * 0.6) / pieces) * perimeter
        let px: number
        let py: number
        const horizontal = width - margin * 2
        const vertical = height - margin * 2
        if (t < horizontal) {
          px = margin + t
          py = margin
        } else if (t < horizontal + vertical) {
          px = width - margin
          py = margin + (t - horizontal)
        } else if (t < horizontal * 2 + vertical) {
          px = width - margin - (t - horizontal - vertical)
          py = height - margin
        } else {
          px = margin
          py = height - margin - (t - horizontal * 2 - vertical)
        }
        const size = minDim * (0.008 + rand() * 0.01)
        ctx.save()
        ctx.translate(px, py)
        ctx.rotate(rand() * Math.PI)
        ctx.fillStyle = colors[index % colors.length] ?? PALETTE.coral
        const shape = index % 3
        if (shape === 0) {
          ctx.beginPath()
          ctx.arc(0, 0, size * 0.55, 0, TAU)
          ctx.fill()
        } else if (shape === 1) {
          ctx.fillRect(-size * 0.8, -size * 0.32, size * 1.6, size * 0.64)
        } else {
          ctx.beginPath()
          ctx.moveTo(0, -size * 0.8)
          ctx.lineTo(size * 0.75, size * 0.6)
          ctx.lineTo(-size * 0.75, size * 0.6)
          ctx.closePath()
          ctx.fill()
        }
        ctx.restore()
      }
      break
    }
    case 'lace': {
      const h = minDim * 0.062
      paintLace(ctx, 0, 0, width, h, PALETTE.paper)
      ctx.save()
      ctx.translate(width, height)
      ctx.rotate(Math.PI)
      paintLace(ctx, 0, 0, width, h, PALETTE.paper)
      ctx.restore()
      break
    }
    case 'hearts': {
      const margin = minDim * 0.04
      const horizontal = width - margin * 2
      const vertical = height - margin * 2
      const perimeter = 2 * (horizontal + vertical)
      const count = Math.max(16, Math.round(perimeter / (minDim * 0.11)))
      for (let index = 0; index < count; index += 1) {
        const t = ((index + 0.5) / count) * perimeter
        let px: number
        let py: number
        if (t < horizontal) {
          px = margin + t
          py = margin
        } else if (t < horizontal + vertical) {
          px = width - margin
          py = margin + (t - horizontal)
        } else if (t < horizontal * 2 + vertical) {
          px = width - margin - (t - horizontal - vertical)
          py = height - margin
        } else {
          px = margin
          py = height - margin - (t - horizontal * 2 - vertical)
        }
        const size = minDim * (index % 2 === 0 ? 0.048 : 0.036)
        paintHeart(ctx, px, py, size, size * 0.92, index % 3 === 0 ? PALETTE.coral : PALETTE.pink)
      }
      break
    }
    case 'polaroid': {
      const side = minDim * 0.034
      const bottom = minDim * 0.085
      ctx.fillStyle = '#fffdf8'
      ctx.fillRect(0, 0, width, side)
      ctx.fillRect(0, 0, side, height)
      ctx.fillRect(width - side, 0, side, height)
      ctx.fillRect(0, height - bottom, width, bottom)
      ctx.strokeStyle = 'rgba(31,27,45,0.14)'
      ctx.lineWidth = Math.max(1, minDim * 0.002)
      ctx.strokeRect(side, side, width - side * 2, height - side * 2 - 0)
      break
    }
    case 'checkers': {
      const cell = minDim * 0.03
      const rows = 2
      for (let row = 0; row < rows; row += 1) {
        for (let x = 0, col = 0; x < width; x += cell, col += 1) {
          for (const topY of [row * cell, height - (rows - row) * cell]) {
            ctx.fillStyle = (row + col) % 2 === 0 ? PALETTE.ink : PALETTE.paper
            ctx.fillRect(x, topY, cell, cell)
          }
        }
      }
      break
    }
    case 'stars': {
      const margin = minDim * 0.04
      const horizontal = width - margin * 2
      const vertical = height - margin * 2
      const perimeter = 2 * (horizontal + vertical)
      const count = Math.max(12, Math.round(perimeter / (minDim * 0.13)))
      for (let index = 0; index < count; index += 1) {
        const t = ((index + 0.5) / count) * perimeter
        let px: number
        let py: number
        if (t < horizontal) {
          px = margin + t
          py = margin
        } else if (t < horizontal + vertical) {
          px = width - margin
          py = margin + (t - horizontal)
        } else if (t < horizontal * 2 + vertical) {
          px = width - margin - (t - horizontal - vertical)
          py = height - margin
        } else {
          px = margin
          py = height - margin - (t - horizontal * 2 - vertical)
        }
        const size = minDim * (index % 2 === 0 ? 0.034 : 0.042)
        if (index % 2 === 0) paintSparkle(ctx, px, py, size, size, PALETTE.sun)
        else paintStar(ctx, px, py, size, size, accent)
      }
      break
    }
    case 'rays': {
      const length = minDim * 0.05
      const base = minDim * 0.07
      const step = base * 2
      let index = 0
      const colorFor = (i: number): string => (i % 2 === 0 ? accent : PALETTE.sun)
      for (let x = step / 2; x < width; x += step, index += 1) {
        ctx.fillStyle = colorFor(index)
        ctx.globalAlpha = 0.6
        ctx.beginPath()
        ctx.moveTo(x - base / 2, 0)
        ctx.lineTo(x + base / 2, 0)
        ctx.lineTo(x, length)
        ctx.closePath()
        ctx.fill()
        ctx.beginPath()
        ctx.moveTo(x - base / 2, height)
        ctx.lineTo(x + base / 2, height)
        ctx.lineTo(x, height - length)
        ctx.closePath()
        ctx.fill()
      }
      for (let y = step; y < height - step / 2; y += step, index += 1) {
        ctx.fillStyle = colorFor(index)
        ctx.globalAlpha = 0.6
        ctx.beginPath()
        ctx.moveTo(0, y - base / 2)
        ctx.lineTo(0, y + base / 2)
        ctx.lineTo(length, y)
        ctx.closePath()
        ctx.fill()
        ctx.beginPath()
        ctx.moveTo(width, y - base / 2)
        ctx.lineTo(width, y + base / 2)
        ctx.lineTo(width - length, y)
        ctx.closePath()
        ctx.fill()
      }
      ctx.globalAlpha = 1
      break
    }
    case 'snow': {
      const margin = minDim * 0.038
      const topCount = Math.max(4, Math.round((width - margin * 2) / (minDim * 0.11)))
      const topStep = (width - margin * 2) / topCount
      for (let index = 0; index < topCount; index += 1) {
        const size = minDim * (index % 2 === 0 ? 0.042 : 0.03)
        paintSnowflake(
          ctx,
          margin + topStep * (index + 0.5),
          margin,
          size,
          size,
          index % 3 === 0 ? PALETTE.sky : accent,
        )
      }
      const sideBottom = height * 0.78
      const sideCount = Math.max(2, Math.round((sideBottom - margin) / (minDim * 0.12)))
      const sideStep = (sideBottom - margin) / sideCount
      for (let index = 0; index < sideCount; index += 1) {
        const size = minDim * (index % 2 === 0 ? 0.03 : 0.026)
        const py = margin + sideStep * (index + 0.5)
        paintSnowflake(ctx, margin, py, size, size, accent)
        paintSnowflake(ctx, width - margin, py, size, size, accent)
      }
      break
    }
    case 'lights': {
      const bulbR = minDim * 0.011
      const strand = minDim * 0.026
      const colors = [PALETTE.coral, PALETTE.sun, PALETTE.mint, PALETTE.sky]
      const steps = Math.max(2, Math.round(width / (minDim * 0.09)))
      const baseY = minDim * 0.004
      ctx.strokeStyle = 'rgba(31,27,45,0.4)'
      ctx.lineWidth = Math.max(1, minDim * 0.0025)
      ctx.beginPath()
      for (let index = 0; index <= steps; index += 1) {
        const x = (width * index) / steps
        const y = baseY + strand * (index % 2 === 0 ? 0.18 : 1)
        if (index === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
      for (let index = 1; index < steps; index += 1) {
        const x = (width * index) / steps
        const y = baseY + strand * (index % 2 === 0 ? 0.18 : 1) + bulbR * 1.15
        ctx.beginPath()
        ctx.arc(x, y, bulbR, 0, TAU)
        ctx.fillStyle = colors[index % colors.length] ?? PALETTE.coral
        ctx.fill()
      }
      break
    }
    case 'candy': {
      const barH = minDim * 0.032
      const stripe = minDim * 0.022
      for (const topY of [0, height - barH] as const) {
        ctx.save()
        ctx.beginPath()
        ctx.rect(0, topY, width, barH)
        ctx.clip()
        ctx.fillStyle = PALETTE.paper
        ctx.fillRect(0, topY, width, barH)
        ctx.fillStyle = PALETTE.coral
        for (let x = -barH; x < width + barH; x += stripe * 2) {
          ctx.beginPath()
          ctx.moveTo(x, topY)
          ctx.lineTo(x + stripe, topY)
          ctx.lineTo(x + stripe - barH, topY + barH)
          ctx.lineTo(x - barH, topY + barH)
          ctx.closePath()
          ctx.fill()
        }
        ctx.restore()
        ctx.strokeStyle = 'rgba(31,27,45,0.18)'
        ctx.lineWidth = Math.max(1, minDim * 0.0018)
        ctx.beginPath()
        ctx.moveTo(0, topY + 0.5)
        ctx.lineTo(width, topY + 0.5)
        ctx.moveTo(0, topY + barH - 0.5)
        ctx.lineTo(width, topY + barH - 0.5)
        ctx.stroke()
      }
      break
    }
    case 'ornaments': {
      const ballR = minDim * 0.016
      const spacing = minDim * 0.14
      const count = Math.max(2, Math.floor(width / spacing))
      const step = width / count
      const colors = [PALETTE.coral, PALETTE.mint, PALETTE.sun, PALETTE.sky]
      for (let index = 0; index < count; index += 1) {
        const x = step * (index + 0.5)
        const threadEnd = minDim * 0.016
        const cy = minDim * 0.036
        ctx.strokeStyle = PALETTE.ink
        ctx.lineWidth = Math.max(1, minDim * 0.0025)
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, threadEnd)
        ctx.stroke()
        ctx.fillStyle = colors[index % colors.length] ?? PALETTE.coral
        ctx.beginPath()
        ctx.roundRect(x - ballR * 0.4, threadEnd, ballR * 0.8, ballR * 0.6, ballR * 0.2)
        ctx.fill()
        ctx.beginPath()
        ctx.arc(x, cy, ballR, 0, TAU)
        ctx.fill()
        ctx.beginPath()
        ctx.arc(x - ballR * 0.34, cy - ballR * 0.34, ballR * 0.26, 0, TAU)
        ctx.fillStyle = 'rgba(255,255,255,0.65)'
        ctx.fill()
      }
      break
    }
    case 'fireworks': {
      const burst = (
        cx: number,
        cy: number,
        radius: number,
        color: string,
        color2: string,
      ): void => {
        ctx.lineCap = 'round'
        for (let index = 0; index < 8; index += 1) {
          const angle = (Math.PI / 4) * index + 0.2
          ctx.strokeStyle = index % 2 === 0 ? color : color2
          ctx.lineWidth = Math.max(1, radius * 0.12)
          ctx.beginPath()
          ctx.moveTo(cx + Math.cos(angle) * radius * 0.32, cy + Math.sin(angle) * radius * 0.32)
          ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius)
          ctx.stroke()
          ctx.beginPath()
          ctx.arc(
            cx + Math.cos(angle) * radius,
            cy + Math.sin(angle) * radius,
            Math.max(1, radius * 0.1),
            0,
            TAU,
          )
          ctx.fillStyle = index % 2 === 0 ? color : color2
          ctx.fill()
        }
      }
      burst(minDim * 0.055, minDim * 0.05, minDim * 0.03, PALETTE.mint, PALETTE.sun)
      burst(width - minDim * 0.055, minDim * 0.05, minDim * 0.03, PALETTE.coral, accent)
      break
    }
    case 'champagne-gold': {
      const outer = minDim * 0.018
      const inner = minDim * 0.032
      ctx.strokeStyle = '#d4af6a'
      ctx.lineWidth = Math.max(1.5, minDim * 0.005)
      ctx.beginPath()
      ctx.roundRect(outer, outer, width - outer * 2, height - outer * 2, minDim * 0.022)
      ctx.stroke()
      ctx.lineWidth = Math.max(1, minDim * 0.0022)
      ctx.beginPath()
      ctx.roundRect(inner, inner, width - inner * 2, height - inner * 2, minDim * 0.014)
      ctx.stroke()
      const corner = minDim * 0.044
      for (const [cx, cy] of [
        [corner, corner],
        [width - corner, corner],
        [corner, height - corner],
        [width - corner, height - corner],
      ] as const) {
        paintSparkle(ctx, cx, cy, minDim * 0.032, minDim * 0.032, '#d4af6a')
      }
      break
    }
    case 'pearl-trim': {
      const margin = minDim * 0.026
      const horizontal = width - margin * 2
      const vertical = height - margin * 2
      const perimeter = 2 * (horizontal + vertical)
      const count = Math.max(20, Math.round(perimeter / (minDim * 0.052)))
      const pearlSize = minDim * 0.028
      for (let index = 0; index < count; index += 1) {
        const t = ((index + 0.5) / count) * perimeter
        let px: number
        let py: number
        if (t < horizontal) {
          px = margin + t
          py = margin
        } else if (t < horizontal + vertical) {
          px = width - margin
          py = margin + (t - horizontal)
        } else if (t < horizontal * 2 + vertical) {
          px = width - margin - (t - horizontal - vertical)
          py = height - margin
        } else {
          px = margin
          py = height - margin - (t - horizontal * 2 - vertical)
        }
        paintPearl(ctx, px, py, pearlSize, pearlSize, '#fffaf2')
      }
      break
    }
    case 'ticket-stub': {
      const inset = minDim * 0.022
      const notch = minDim * 0.032
      ctx.strokeStyle = PALETTE.ink
      ctx.lineWidth = Math.max(1.5, minDim * 0.004)
      ctx.setLineDash([minDim * 0.018, minDim * 0.012])
      ctx.beginPath()
      ctx.roundRect(inset, inset, width - inset * 2, height - inset * 2, minDim * 0.016)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = PALETTE.ink
      for (const [cx, cy] of [
        [0, height * 0.5],
        [width, height * 0.5],
      ] as const) {
        ctx.beginPath()
        ctx.arc(cx, cy, notch, 0, TAU)
        ctx.fill()
      }
      break
    }
    case 'studio-mat': {
      const mat = minDim * 0.036
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = mat
      ctx.strokeRect(mat / 2, mat / 2, width - mat, height - mat)
      ctx.strokeStyle = 'rgba(31,27,45,0.22)'
      ctx.lineWidth = Math.max(1, minDim * 0.0025)
      ctx.strokeRect(mat, mat, width - mat * 2, height - mat * 2)
      break
    }
    case 'holo-chrome': {
      const inset = minDim * 0.02
      const grad = ctx.createLinearGradient(0, 0, width, height)
      grad.addColorStop(0, '#a8d8ff')
      grad.addColorStop(0.35, '#f6d1ff')
      grad.addColorStop(0.7, '#ffffff')
      grad.addColorStop(1, '#9be8d8')
      ctx.strokeStyle = grad
      ctx.lineWidth = Math.max(3, minDim * 0.016)
      ctx.beginPath()
      ctx.roundRect(inset, inset, width - inset * 2, height - inset * 2, minDim * 0.028)
      ctx.stroke()
      ctx.strokeStyle = 'rgba(31,27,45,0.25)'
      ctx.lineWidth = Math.max(1, minDim * 0.0025)
      ctx.beginPath()
      ctx.roundRect(
        inset + minDim * 0.012,
        inset + minDim * 0.012,
        width - (inset + minDim * 0.012) * 2,
        height - (inset + minDim * 0.012) * 2,
        minDim * 0.02,
      )
      ctx.stroke()
      break
    }
    case 'velvet-crimson': {
      const inset = minDim * 0.02
      ctx.strokeStyle = '#9e1c2f'
      ctx.lineWidth = Math.max(3, minDim * 0.014)
      ctx.beginPath()
      ctx.roundRect(inset, inset, width - inset * 2, height - inset * 2, minDim * 0.024)
      ctx.stroke()
      ctx.strokeStyle = '#d4af6a'
      ctx.lineWidth = Math.max(1, minDim * 0.0025)
      ctx.beginPath()
      ctx.roundRect(
        inset + minDim * 0.012,
        inset + minDim * 0.012,
        width - (inset + minDim * 0.012) * 2,
        height - (inset + minDim * 0.012) * 2,
        minDim * 0.018,
      )
      ctx.stroke()
      break
    }
    case 'pastel-scallop': {
      const h = minDim * 0.048
      paintLace(ctx, 0, 0, width, h, '#ffd9e8')
      ctx.save()
      ctx.translate(width, height)
      ctx.rotate(Math.PI)
      paintLace(ctx, 0, 0, width, h, '#ffd9e8')
      ctx.restore()
      break
    }
    case 'silver-corner': {
      const inset = minDim * 0.024
      const arm = minDim * 0.08
      ctx.strokeStyle = '#b9c4d4'
      ctx.lineWidth = Math.max(2, minDim * 0.006)
      ctx.lineCap = 'round'
      for (const [x0, y0, dx, dy] of [
        [inset, inset, 1, 1],
        [width - inset, inset, -1, 1],
        [inset, height - inset, 1, -1],
        [width - inset, height - inset, -1, -1],
      ] as const) {
        ctx.beginPath()
        ctx.moveTo(x0, y0 + dy * arm)
        ctx.lineTo(x0, y0)
        ctx.lineTo(x0 + dx * arm, y0)
        ctx.stroke()
      }
      break
    }
    case 'cinema-frame': {
      const bar = minDim * 0.044
      ctx.fillStyle = '#14121b'
      ctx.fillRect(0, 0, width, bar)
      ctx.fillRect(0, height - bar, width, bar)
      ctx.strokeStyle = '#d4af6a'
      ctx.lineWidth = Math.max(1, minDim * 0.0025)
      ctx.beginPath()
      ctx.moveTo(0, bar)
      ctx.lineTo(width, bar)
      ctx.moveTo(0, height - bar)
      ctx.lineTo(width, height - bar)
      ctx.stroke()
      break
    }
    default:
      break
  }
  ctx.restore()
}

export function getCrop(doc: EditorDoc, index: number): EditorCrop {
  return doc.crops[String(index)] ?? { zoom: 1, offsetX: 0, offsetY: 0 }
}

function insetRect(rect: CellRect, inset: number): CellRect {
  return {
    index: rect.index,
    x: rect.x + inset,
    y: rect.y + inset,
    width: Math.max(1, rect.width - inset * 2),
    height: Math.max(1, rect.height - inset * 2),
  }
}

function slotPath(
  ctx: CanvasRenderingContext2D,
  rect: CellRect,
  shape: SlotShape,
  radius: number,
): void {
  const { x, y, width: w, height: h } = rect
  const cx = x + w / 2
  const cy = y + h / 2
  ctx.beginPath()
  switch (shape) {
    case 'circle':
      ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, TAU)
      break
    case 'heart':
      heartPath(ctx, cx, cy, w * 0.98, h * 0.98)
      break
    case 'arch': {
      const r = Math.min(w / 2, h / 2)
      const bottomR = Math.min(radius, r * 0.5)
      ctx.moveTo(x, y + h - bottomR)
      ctx.lineTo(x, y + r)
      ctx.arc(cx, y + r, w / 2, Math.PI, 0, false)
      ctx.lineTo(x + w, y + h - bottomR)
      ctx.quadraticCurveTo(x + w, y + h, x + w - bottomR, y + h)
      ctx.lineTo(x + bottomR, y + h)
      ctx.quadraticCurveTo(x, y + h, x, y + h - bottomR)
      ctx.closePath()
      break
    }
    default:
      ctx.roundRect(x, y, w, h, radius)
  }
}

function drawPhotoInRect(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource & { width: number; height: number },
  rect: CellRect,
  crop: EditorCrop,
  shape: SlotShape,
  radius: number,
): void {
  ctx.save()
  slotPath(ctx, rect, shape, radius)
  ctx.clip()
  ctx.fillStyle = PALETTE.paperDeep
  ctx.fillRect(rect.x, rect.y, rect.width, rect.height)
  const zoom = clamp(crop.zoom ?? 1, 1, 3)
  const coverScale = Math.max(rect.width / image.width, rect.height / image.height) * zoom
  const drawWidth = image.width * coverScale
  const drawHeight = image.height * coverScale
  const overflowX = Math.max(0, (drawWidth - rect.width) / 2)
  const overflowY = Math.max(0, (drawHeight - rect.height) / 2)
  const dx = rect.x + (rect.width - drawWidth) / 2 + clamp(crop.offsetX ?? 0, -1, 1) * overflowX
  const dy = rect.y + (rect.height - drawHeight) / 2 + clamp(crop.offsetY ?? 0, -1, 1) * overflowY
  if (crop.flipX || crop.flipY) {
    const cx = rect.x + rect.width / 2
    const cy = rect.y + rect.height / 2
    ctx.translate(cx, cy)
    ctx.scale(crop.flipX ? -1 : 1, crop.flipY ? -1 : 1)
    ctx.translate(-cx, -cy)
  }
  ctx.drawImage(image, dx, dy, drawWidth, drawHeight)
  ctx.restore()
}

function drawEmptyCell(
  ctx: CanvasRenderingContext2D,
  rect: CellRect,
  shape: SlotShape,
  radius: number,
  minDim: number,
): void {
  ctx.save()
  slotPath(ctx, rect, shape, radius)
  ctx.fillStyle = '#f5ede2'
  ctx.fill()
  ctx.strokeStyle = 'rgba(31,27,45,0.16)'
  ctx.lineWidth = Math.max(1, minDim * 0.0035)
  ctx.setLineDash([minDim * 0.018, minDim * 0.014])
  ctx.stroke()
  ctx.setLineDash([])
  const badgeR = Math.max(12, Math.min(rect.width, rect.height) * 0.11)
  const cx = rect.x + rect.width / 2
  const cy = rect.y + rect.height / 2
  ctx.beginPath()
  ctx.arc(cx, cy, badgeR, 0, TAU)
  ctx.fillStyle = 'rgba(255,255,255,0.75)'
  ctx.fill()
  ctx.fillStyle = PALETTE.inkSoft
  ctx.font = `600 ${Math.max(11, badgeR * 0.9)}px ${SANS_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(String(rect.index + 1), cx, cy + 0.5)
  ctx.restore()
}

function drawSlotNumber(
  ctx: CanvasRenderingContext2D,
  cell: CellRect,
  value: number,
  geometry: ResolvedGeometry,
  accent: string,
): void {
  const spec = geometry.slotNumbers
  if (!spec) return
  const m = Math.min(cell.width, cell.height)
  const bg = resolveColor(spec.bg, accent)
  const fg = resolveColor(spec.fg, accent)
  const shape = spec.shape ?? 'circle'
  let cx: number
  let cy: number
  if (geometry.slotShape === 'polaroid') {
    const pad = m * 0.055
    const bottom = m * 0.17
    cx = cell.x + pad + pad * 1.3
    cy = cell.y + cell.height - bottom * 0.55
  } else {
    cx = cell.x + m * 0.12
    cy = cell.y + m * 0.12
  }
  const r = Math.max(10, m * 0.062)
  ctx.save()
  ctx.fillStyle = bg
  ctx.beginPath()
  if (shape === 'pill') {
    ctx.roundRect(cx - r * 1.3, cy - r * 0.82, r * 2.6, r * 1.64, r * 0.82)
  } else if (shape === 'square') {
    ctx.roundRect(cx - r * 0.86, cy - r * 0.86, r * 1.72, r * 1.72, r * 0.4)
  } else {
    ctx.arc(cx, cy, r, 0, TAU)
  }
  ctx.fill()
  ctx.lineWidth = Math.max(1.5, r * 0.1)
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'
  ctx.stroke()
  ctx.fillStyle = fg
  ctx.font = `600 ${r * 1.15}px ${SANS_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(String(value), cx, cy + r * 0.05)
  ctx.restore()
}

function drawStickerItem(
  ctx: CanvasRenderingContext2D,
  item: EditorStickerItem,
  geometry: ResolvedGeometry,
  stickerImages?: Record<string, CanvasImageSource>,
): void {
  const custom = stickerImages?.[item.stickerId]
  const def = getSticker(item.stickerId)
  if (!custom && !def) return
  const size = item.size * geometry.minDim
  ctx.save()
  ctx.translate(item.x * geometry.width, item.y * geometry.height)
  ctx.rotate((item.rotation * Math.PI) / 180)
  ctx.globalAlpha *= clamp(item.opacity, 0.1, 1)
  ctx.scale(size / 100, size / 100)
  ctx.translate(-50, -50)
  if (custom) ctx.drawImage(custom, 0, 0, 100, 100)
  else def?.draw(ctx)
  ctx.restore()
}

export function getStickerBox(
  item: EditorStickerItem,
  geometry: ResolvedGeometry,
): { x: number; y: number; width: number; height: number } {
  const size = item.size * geometry.minDim
  return {
    x: item.x * geometry.width - size / 2,
    y: item.y * geometry.height - size / 2,
    width: size,
    height: size,
  }
}

export function getTextBox(
  item: EditorTextItem,
  doc: EditorDoc,
  geometry: ResolvedGeometry,
): { x: number; y: number; width: number; height: number } {
  const ctx = getMeasureContext()
  const blockX = item.x * geometry.width
  const blockY = item.y * geometry.height
  const blockWidth = item.width * geometry.width
  if (!ctx) {
    return { x: blockX, y: blockY, width: blockWidth, height: item.size * geometry.minDim }
  }
  const layout = layoutTextItem(ctx, item, doc, geometry)
  if (!layout) {
    return { x: blockX, y: blockY, width: blockWidth, height: item.size * geometry.minDim }
  }
  return { x: blockX, y: blockY, width: layout.blockWidth, height: layout.blockHeight }
}

export function hitTestSelection(
  doc: EditorDoc,
  geometry: ResolvedGeometry,
  pointX: number,
  pointY: number,
): EditorSelection | null {
  for (let index = doc.stickers.length - 1; index >= 0; index -= 1) {
    const item = doc.stickers[index]
    if (!item) continue
    const cx = item.x * geometry.width
    const cy = item.y * geometry.height
    const half = (item.size * geometry.minDim) / 2
    const rad = (-item.rotation * Math.PI) / 180
    const dx = pointX - cx
    const dy = pointY - cy
    const localX = dx * Math.cos(rad) - dy * Math.sin(rad)
    const localY = dx * Math.sin(rad) + dy * Math.cos(rad)
    if (Math.abs(localX) <= half && Math.abs(localY) <= half) {
      return { type: 'sticker', id: item.id }
    }
  }
  for (let index = doc.textItems.length - 1; index >= 0; index -= 1) {
    const item = doc.textItems[index]
    if (!item) continue
    const box = getTextBox(item, doc, geometry)
    const cx = box.x + box.width / 2
    const cy = box.y + box.height / 2
    const rad = -((item.rotation ?? 0) * Math.PI) / 180
    const dx = pointX - cx
    const dy = pointY - cy
    const localX = cx + dx * Math.cos(rad) - dy * Math.sin(rad)
    const localY = cy + dx * Math.sin(rad) + dy * Math.cos(rad)
    if (
      localX >= box.x &&
      localX <= box.x + box.width &&
      localY >= box.y - box.height * 0.1 &&
      localY <= box.y + box.height * 1.1
    ) {
      return { type: 'text', id: item.id }
    }
  }
  return null
}

function drawSelection(
  ctx: CanvasRenderingContext2D,
  doc: EditorDoc,
  geometry: ResolvedGeometry,
  selection: EditorSelection,
): void {
  let box: { x: number; y: number; width: number; height: number }
  let rotation: number
  if (selection.type === 'sticker') {
    const item = doc.stickers.find((entry) => entry.id === selection.id)
    if (!item) return
    const pad = geometry.minDim * 0.012
    box = getStickerBox(item, geometry)
    box = {
      x: box.x - pad,
      y: box.y - pad,
      width: box.width + pad * 2,
      height: box.height + pad * 2,
    }
    rotation = (item.rotation * Math.PI) / 180
  } else {
    const item = doc.textItems.find((entry) => entry.id === selection.id)
    if (!item) return
    const pad = geometry.minDim * 0.01
    box = getTextBox(item, doc, geometry)
    box = {
      x: box.x - pad,
      y: box.y - pad,
      width: box.width + pad * 2,
      height: box.height + pad * 2,
    }
    rotation = ((item.rotation ?? 0) * Math.PI) / 180
  }
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(rotation)
  ctx.setLineDash([geometry.minDim * 0.02, geometry.minDim * 0.014])
  ctx.lineWidth = geometry.minDim * 0.008
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'
  ctx.strokeRect(-box.width / 2, -box.height / 2, box.width, box.height)
  ctx.lineWidth = geometry.minDim * 0.004
  ctx.strokeStyle = PALETTE.coralDeep
  ctx.strokeRect(-box.width / 2, -box.height / 2, box.width, box.height)
  ctx.restore()
}

export interface DrawDocumentOptions {
  /** Gambar per sel, sudah difilter. null berarti sel kosong. */
  images: (CanvasImageSource | null)[]
  customBackgroundImage?: CanvasImageSource | null
  selection?: EditorSelection | null
  /** Gambar stiker unggahan, dipetakan dari stickerId. */
  stickerImages?: Record<string, CanvasImageSource>
}

export function drawDocument(
  ctx: CanvasRenderingContext2D,
  doc: EditorDoc,
  options: DrawDocumentOptions,
): void {
  const geometry = computeGeometry(doc)
  const { width, height, minDim, template } = geometry

  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, width, height)
  ctx.clip()

  const customBgOn =
    doc.backgroundMode === 'custom' ||
    (doc.backgroundMode === undefined && Boolean(doc.customBackground))

  if (customBgOn) {
    if (doc.customBackground && options.customBackgroundImage) {
      const image = options.customBackgroundImage as CanvasImageSource & {
        width: number
        height: number
      }
      const scale = Math.max(width / image.width, height / image.height)
      const dw = image.width * scale
      const dh = image.height * scale
      ctx.drawImage(image, (width - dw) / 2, (height - dh) / 2, dw, dh)
    } else {
      getBackground(doc.backgroundId).paint(ctx, width, height)
    }
  } else if (template) {
    const bg = template.background
    if (bg.type === 'solid') {
      ctx.fillStyle = bg.color
      ctx.fillRect(0, 0, width, height)
    } else if (bg.type === 'gradient') {
      const rad = ((bg.angle ?? 160) * Math.PI) / 180
      const cx = width / 2
      const cy = height / 2
      const half = Math.abs(Math.cos(rad)) * (width / 2) + Math.abs(Math.sin(rad)) * (height / 2)
      const gradient = ctx.createLinearGradient(
        cx - Math.cos(rad) * half,
        cy - Math.sin(rad) * half,
        cx + Math.cos(rad) * half,
        cy + Math.sin(rad) * half,
      )
      gradient.addColorStop(0, bg.from)
      gradient.addColorStop(1, bg.to)
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, width, height)
    } else {
      paintPattern(ctx, width, height, bg)
    }
  } else {
    getBackground(doc.backgroundId).paint(ctx, width, height)
  }

  if (template && geometry.paper) {
    const { paper } = geometry
    ctx.save()
    if (template.paper.shadow) {
      ctx.shadowColor = 'rgba(20,16,32,0.22)'
      ctx.shadowBlur = minDim * 0.036
      ctx.shadowOffsetY = minDim * 0.012
    }
    ctx.fillStyle = template.paper.color
    ctx.beginPath()
    ctx.roundRect(paper.x, paper.y, paper.width, paper.height, paper.radius)
    ctx.fill()
    ctx.restore()
    if (template.paper.border) {
      ctx.save()
      ctx.strokeStyle = resolveColor(template.paper.border.color, doc.accent)
      ctx.lineWidth = Math.max(1, template.paper.border.width * minDim)
      ctx.beginPath()
      ctx.roundRect(paper.x, paper.y, paper.width, paper.height, paper.radius)
      ctx.stroke()
      ctx.restore()
    } else {
      ctx.save()
      ctx.strokeStyle = 'rgba(31,27,45,0.08)'
      ctx.lineWidth = Math.max(1, minDim * 0.002)
      ctx.beginPath()
      ctx.roundRect(paper.x, paper.y, paper.width, paper.height, paper.radius)
      ctx.stroke()
      ctx.restore()
    }
  }

  if (template) {
    for (const dec of template.decorations) {
      if ((dec.layer ?? 'back') === 'back') drawDecoration(ctx, dec, doc.accent, geometry)
    }
  }

  geometry.cells.forEach((cell, index) => {
    const image = options.images[index] ?? null
    const m = Math.min(cell.width, cell.height)
    const shape = geometry.slotShape
    const tiltDeg = geometry.slotTilt * (index % 2 === 0 ? -1 : 1)
    ctx.save()
    if (tiltDeg !== 0) {
      const ccx = cell.x + cell.width / 2
      const ccy = cell.y + cell.height / 2
      ctx.translate(ccx, ccy)
      ctx.rotate((tiltDeg * Math.PI) / 180)
      ctx.translate(-ccx, -ccy)
    }
    let photoCell: CellRect = cell
    let photoRadius = Math.max(2, geometry.cellRadius)
    if (shape === 'polaroid') {
      ctx.save()
      ctx.shadowColor = 'rgba(20,16,32,0.18)'
      ctx.shadowBlur = minDim * 0.022
      ctx.shadowOffsetY = minDim * 0.007
      ctx.fillStyle = '#fffdf9'
      ctx.beginPath()
      ctx.roundRect(cell.x, cell.y, cell.width, cell.height, Math.max(4, m * 0.025))
      ctx.fill()
      ctx.restore()
      ctx.save()
      ctx.strokeStyle = 'rgba(31,27,45,0.08)'
      ctx.lineWidth = Math.max(1, minDim * 0.002)
      ctx.beginPath()
      ctx.roundRect(cell.x, cell.y, cell.width, cell.height, Math.max(4, m * 0.025))
      ctx.stroke()
      ctx.restore()
      const pad = m * 0.055
      const bottom = m * 0.17
      photoCell = {
        index,
        x: cell.x + pad,
        y: cell.y + pad,
        width: cell.width - pad * 2,
        height: Math.max(4, cell.height - pad * 2 - bottom),
      }
      photoRadius = Math.max(2, m * 0.012)
    } else if (geometry.slotFrameColor && shape !== 'circle' && shape !== 'heart') {
      const frameInset = m * 0.035
      slotPath(ctx, cell, shape, geometry.cellRadius)
      ctx.fillStyle = geometry.slotFrameColor
      ctx.fill()
      photoCell = insetRect(cell, frameInset)
      photoRadius = Math.max(2, geometry.cellRadius - frameInset)
    } else if (geometry.slotFrameColor) {
      const frameInset = m * 0.05
      slotPath(ctx, cell, shape, geometry.cellRadius)
      ctx.fillStyle = geometry.slotFrameColor
      ctx.fill()
      photoCell = insetRect(cell, frameInset)
      photoRadius = geometry.cellRadius
    }

    if (image) {
      const drawable = image as CanvasImageSource & { width: number; height: number }
      drawPhotoInRect(ctx, drawable, photoCell, getCrop(doc, index), shape, photoRadius)
    } else {
      drawEmptyCell(ctx, photoCell, shape, photoRadius, minDim)
    }

    if (geometry.innerBorder) {
      const ib = geometry.innerBorder
      const inset = ib.width / 2 + minDim * 0.002
      ctx.save()
      ctx.strokeStyle = ib.color
      ctx.lineWidth = ib.width
      slotPath(ctx, insetRect(photoCell, inset), shape, Math.max(2, photoRadius - inset))
      ctx.stroke()
      ctx.restore()
    }

    drawSlotNumber(ctx, cell, index + 1, geometry, doc.accent)
    ctx.restore()
  })

  if (template) {
    ctx.save()
    if (geometry.paper) {
      ctx.beginPath()
      ctx.roundRect(
        geometry.paper.x,
        geometry.paper.y,
        geometry.paper.width,
        geometry.paper.height,
        geometry.paper.radius,
      )
      ctx.clip()
    }
    for (const dec of template.decorations) {
      if (dec.layer === 'front') drawDecoration(ctx, dec, doc.accent, geometry)
    }
    ctx.restore()
  }

  if (doc.borderId) drawBorder(ctx, doc.borderId, geometry, doc.accent)

  for (const item of doc.textItems) drawTextItem(ctx, item, doc, geometry)
  for (const item of doc.stickers) drawStickerItem(ctx, item, geometry, options.stickerImages)

  if (options.selection) drawSelection(ctx, doc, geometry, options.selection)

  ctx.restore()
}

// ---------------------------------------------------------------------------
// Filter gambar
// ---------------------------------------------------------------------------

export function isFilterIdentity(doc: Pick<EditorDoc, 'filterId' | 'filterAdjust'>): boolean {
  const preset = FILTER_PRESETS[doc.filterId]
  const adjust = doc.filterAdjust
  return (
    preset.id === 'original' &&
    preset.brightness === 0 &&
    preset.contrast === 0 &&
    preset.saturation === 0 &&
    preset.temperature === 0 &&
    preset.grayscale === 0 &&
    preset.sepia === 0 &&
    preset.fade === 0 &&
    adjust.brightness === 0 &&
    adjust.contrast === 0 &&
    adjust.saturation === 0 &&
    (adjust.temperature ?? 0) === 0 &&
    (adjust.vignette ?? 0) === 0
  )
}

export function filterCacheKey(doc: EditorDoc): string {
  const adjust = doc.filterAdjust
  return `${doc.filterId}:${adjust.brightness}:${adjust.contrast}:${adjust.saturation}:${adjust.temperature ?? 0}:${adjust.vignette ?? 0}`
}

/** Terapkan preset + penyesuaian pada gambar. Mengembalikan canvas baru berukuran maksimal `maxEdge`. */
export function applyFilterToImage(
  image: CanvasImageSource & { width: number; height: number },
  doc: Pick<EditorDoc, 'filterId' | 'filterAdjust'>,
  maxEdge = 1600,
): HTMLCanvasElement {
  const preset = FILTER_PRESETS[doc.filterId]
  const adjust = doc.filterAdjust
  const scale = Math.min(1, maxEdge / Math.max(image.width, image.height))
  const width = Math.max(1, Math.round(image.width * scale))
  const height = Math.max(1, Math.round(image.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return canvas
  ctx.drawImage(image, 0, 0, width, height)
  if (isFilterIdentity(doc)) return canvas

  const data = ctx.getImageData(0, 0, width, height)
  const pixels = data.data
  const brightness = 1 + preset.brightness + adjust.brightness / 100
  const contrast = 1 + preset.contrast + adjust.contrast / 100
  const saturation = Math.max(0, 1 + preset.saturation + adjust.saturation / 100)
  const temperature = preset.temperature + ((adjust.temperature ?? 0) / 100) * 0.5
  const warmR = 1 + temperature
  const warmB = 1 - temperature
  const gray = preset.grayscale
  const sepia = preset.sepia
  const fade = preset.fade
  const fadeTarget = 245
  const vignette = Math.max(0, (adjust.vignette ?? 0) / 100)
  const centerX = width / 2
  const centerY = height / 2
  const radius = Math.hypot(centerX, centerY)

  for (let offset = 0; offset < pixels.length; offset += 4) {
    let r = (pixels[offset] ?? 0) / 255
    let g = (pixels[offset + 1] ?? 0) / 255
    let b = (pixels[offset + 2] ?? 0) / 255

    r *= brightness * warmR
    g *= brightness
    b *= brightness * warmB

    r = (r - 0.5) * contrast + 0.5
    g = (g - 0.5) * contrast + 0.5
    b = (b - 0.5) * contrast + 0.5

    if (saturation !== 1) {
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
      r = lum + (r - lum) * saturation
      g = lum + (g - lum) * saturation
      b = lum + (b - lum) * saturation
    }

    if (gray > 0) {
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
      r = r + (lum - r) * gray
      g = g + (lum - g) * gray
      b = b + (lum - b) * gray
    }

    if (sepia > 0) {
      const sr = r * 0.393 + g * 0.769 + b * 0.189
      const sg = r * 0.349 + g * 0.686 + b * 0.168
      const sb = r * 0.272 + g * 0.534 + b * 0.131
      r = r + (sr - r) * sepia
      g = g + (sg - g) * sepia
      b = b + (sb - b) * sepia
    }

    if (fade > 0) {
      const target = fadeTarget / 255
      r = r + (target - r) * fade
      g = g + (target - g) * fade
      b = b + (target - b) * fade
    }

    if (vignette > 0) {
      const pixel = offset >> 2
      const dx = (pixel % width) - centerX
      const dy = Math.floor(pixel / width) - centerY
      const distance = Math.hypot(dx, dy) / radius
      const edge = clamp((distance - 0.42) / 0.58, 0, 1)
      const shade = 1 - vignette * edge * edge * (3 - 2 * edge)
      r *= shade
      g *= shade
      b *= shade
    }

    pixels[offset] = Math.round(clamp(r, 0, 1) * 255)
    pixels[offset + 1] = Math.round(clamp(g, 0, 1) * 255)
    pixels[offset + 2] = Math.round(clamp(b, 0, 1) * 255)
  }
  ctx.putImageData(data, 0, 0)
  return canvas
}

export function makePlainDoc(doc: EditorDoc): EditorDoc {
  return {
    ...doc,
    templateId: null,
    borderId: null,
    textItems: [],
    stickers: [],
    backgroundMode: 'custom',
  }
}

export interface RenderedCanvas {
  canvas: HTMLCanvasElement
  scale: number
  width: number
  height: number
  clamped: boolean
}

export function computeOutputScale(
  layoutId: EditorDoc['layoutId'],
  requestedScale: number,
): { scale: number; width: number; height: number; clamped: boolean } {
  const layout = getLayoutById(layoutId)
  const w = layout.canvasWidth
  const h = layout.canvasHeight
  const maxDimScale = LIMITS.OUTPUT_MAX_DIMENSION / Math.max(w, h)
  const maxPixelScale = Math.sqrt(LIMITS.OUTPUT_MAX_PIXELS / (w * h))
  const limit = Math.min(maxDimScale, maxPixelScale)
  const scale = Math.min(requestedScale, limit)
  return {
    scale,
    width: Math.round(w * scale),
    height: Math.round(h * scale),
    clamped: scale < requestedScale - 0.001,
  }
}

export function drawDocumentToCanvas(
  doc: EditorDoc,
  filteredImages: (CanvasImageSource | null)[],
  requestedScale: number,
  customBackgroundImage?: CanvasImageSource | null,
  stickerImages?: Record<string, CanvasImageSource>,
): RenderedCanvas {
  const out = computeOutputScale(doc.layoutId, requestedScale)
  const canvas = document.createElement('canvas')
  canvas.width = out.width
  canvas.height = out.height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return { canvas, scale: out.scale, width: out.width, height: out.height, clamped: out.clamped }
  }
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.setTransform(out.scale, 0, 0, out.scale, 0, 0)
  drawDocument(ctx, doc, {
    images: filteredImages,
    customBackgroundImage: customBackgroundImage ?? null,
    stickerImages,
  })
  return { canvas, scale: out.scale, width: out.width, height: out.height, clamped: out.clamped }
}
