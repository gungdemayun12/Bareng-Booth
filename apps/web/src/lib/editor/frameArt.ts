import { PALETTE } from './frameTypes'
import type { PatternSpec } from './frameTypes'

/**
 * Seni prosedural bersama: motif dekorasi, pola latar, dan kuas kecil.
 * Semua fungsi menggambar ke Canvas2D dengan koordinat absolut kanvas.
 */

const TAU = Math.PI * 2
const SOFT_INK = 'rgba(31,27,45,0.32)'

function seededRandom(seed: number): () => number {
  let state = seed % 233280 || 1
  return () => {
    state = (state * 9301 + 49297) % 233280
    return state / 233280
  }
}

function verticalGrad(
  ctx: CanvasRenderingContext2D,
  topY: number,
  bottomY: number,
  topColor: string,
  bottomColor: string,
): CanvasGradient {
  const g = ctx.createLinearGradient(0, topY, 0, bottomY)
  g.addColorStop(0, topColor)
  g.addColorStop(1, bottomColor)
  return g
}

export interface MotifStroke {
  stroke?: string
  lineWidth?: number
}

export function heartPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
): void {
  ctx.beginPath()
  ctx.moveTo(cx, cy + h * 0.5)
  ctx.bezierCurveTo(
    cx - w * 0.62,
    cy + h * 0.06,
    cx - w * 0.58,
    cy - h * 0.5,
    cx - w * 0.24,
    cy - h * 0.5,
  )
  ctx.bezierCurveTo(cx - w * 0.08, cy - h * 0.5, cx, cy - h * 0.34, cx, cy - h * 0.2)
  ctx.bezierCurveTo(cx, cy - h * 0.34, cx + w * 0.08, cy - h * 0.5, cx + w * 0.24, cy - h * 0.5)
  ctx.bezierCurveTo(cx + w * 0.58, cy - h * 0.5, cx + w * 0.62, cy + h * 0.06, cx, cy + h * 0.5)
  ctx.closePath()
}

export function paintHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  fill: string,
  glow = true,
): void {
  ctx.save()
  heartPath(ctx, cx, cy, w, h)
  ctx.fillStyle = fill
  ctx.fill()
  if (glow) {
    ctx.clip()
    const shade = verticalGrad(ctx, cy - h * 0.5, cy + h * 0.5, 'rgba(255,255,255,0.28)', 'rgba(31,27,45,0.14)')
    ctx.fillStyle = shade
    ctx.fillRect(cx - w * 0.6, cy - h * 0.55, w * 1.2, h * 1.1)
    ctx.beginPath()
    ctx.ellipse(cx - w * 0.21, cy - h * 0.2, w * 0.1, h * 0.065, -0.55, 0, TAU)
    ctx.fillStyle = 'rgba(255,255,255,0.72)'
    ctx.fill()
  }
  ctx.restore()
}

export function paintStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  fill: string,
  options: MotifStroke & { points?: number; inner?: number; rotation?: number } = {},
): void {
  const outer = Math.min(w, h) / 2
  const inner = outer * (options.inner ?? 0.44)
  const points = options.points ?? 5
  const rotation = options.rotation ?? 0
  ctx.save()
  ctx.beginPath()
  for (let index = 0; index < points * 2; index += 1) {
    const radius = index % 2 === 0 ? outer : inner
    const angle = (Math.PI / points) * index - Math.PI / 2 + rotation
    const px = cx + Math.cos(angle) * radius
    const py = cy + Math.sin(angle) * radius
    if (index === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
  ctx.clip()
  ctx.fillStyle = verticalGrad(ctx, cy - outer, cy + outer, 'rgba(255,255,255,0.32)', 'rgba(31,27,45,0.12)')
  ctx.fillRect(cx - outer, cy - outer, outer * 2, outer * 2)
  ctx.restore()
  if (options.stroke) {
    ctx.save()
    ctx.beginPath()
    for (let index = 0; index < points * 2; index += 1) {
      const radius = index % 2 === 0 ? outer : inner
      const angle = (Math.PI / points) * index - Math.PI / 2 + rotation
      const px = cx + Math.cos(angle) * radius
      const py = cy + Math.sin(angle) * radius
      if (index === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
    ctx.lineWidth = options.lineWidth ?? outer * 0.1
    ctx.lineJoin = 'round'
    ctx.strokeStyle = options.stroke
    ctx.stroke()
    ctx.restore()
  }
}

export function paintSparkle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  fill: string,
): void {
  const rx = w / 2
  const ry = h / 2
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(cx, cy - ry)
  ctx.quadraticCurveTo(cx + rx * 0.14, cy - ry * 0.14, cx + rx, cy)
  ctx.quadraticCurveTo(cx + rx * 0.14, cy + ry * 0.14, cx, cy + ry)
  ctx.quadraticCurveTo(cx - rx * 0.14, cy + ry * 0.14, cx - rx, cy)
  ctx.quadraticCurveTo(cx - rx * 0.14, cy - ry * 0.14, cx, cy - ry)
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
  ctx.beginPath()
  ctx.arc(cx, cy, Math.min(rx, ry) * 0.16, 0, TAU)
  ctx.fillStyle = 'rgba(255,255,255,0.8)'
  ctx.fill()
  ctx.restore()
}

export function paintFlower(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  petal: string,
  center: string = PALETTE.sun,
  petals = 6,
): void {
  const r = Math.min(w, h) / 2
  ctx.save()
  for (let index = 0; index < petals; index += 1) {
    const angle = (TAU / petals) * index + 0.2
    const px = cx + Math.cos(angle) * r * 0.5
    const py = cy + Math.sin(angle) * r * 0.5
    ctx.beginPath()
    ctx.ellipse(px, py, r * 0.45, r * 0.34, angle, 0, TAU)
    ctx.fillStyle = petal
    ctx.fill()
    ctx.strokeStyle = 'rgba(31,27,45,0.12)'
    ctx.lineWidth = Math.max(0.75, r * 0.03)
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.3, 0, TAU)
  ctx.fillStyle = center
  ctx.fill()
  ctx.beginPath()
  ctx.arc(cx - r * 0.08, cy - r * 0.08, r * 0.1, 0, TAU)
  ctx.fillStyle = 'rgba(255,255,255,0.5)'
  ctx.fill()
  ctx.restore()
}

export function paintDaisy(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  petal: string,
  center: string = PALETTE.sun,
): void {
  const r = Math.min(w, h) / 2
  ctx.save()
  for (let index = 0; index < 10; index += 1) {
    const angle = (TAU / 10) * index
    ctx.beginPath()
    ctx.ellipse(
      cx + Math.cos(angle) * r * 0.55,
      cy + Math.sin(angle) * r * 0.55,
      r * 0.42,
      r * 0.18,
      angle,
      0,
      TAU,
    )
    ctx.fillStyle = petal
    ctx.fill()
    ctx.strokeStyle = 'rgba(31,27,45,0.1)'
    ctx.lineWidth = Math.max(0.75, r * 0.025)
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.27, 0, TAU)
  ctx.fillStyle = center
  ctx.fill()
  ctx.beginPath()
  ctx.arc(cx - r * 0.07, cy - r * 0.07, r * 0.09, 0, TAU)
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.fill()
  ctx.restore()
}

export function paintBow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  fill: string,
  knot: string = PALETTE.sun,
): void {
  const line = Math.max(1, Math.min(w, h) * 0.045)
  ctx.lineJoin = 'round'
  ctx.strokeStyle = SOFT_INK
  ctx.lineWidth = line
  for (const side of [-1, 1] as const) {
    ctx.beginPath()
    ctx.moveTo(cx + side * w * 0.08, cy - h * 0.04)
    ctx.bezierCurveTo(
      cx + side * w * 0.3,
      cy - h * 0.6,
      cx + side * w * 0.56,
      cy - h * 0.48,
      cx + side * w * 0.5,
      cy - h * 0.02,
    )
    ctx.bezierCurveTo(
      cx + side * w * 0.46,
      cy + h * 0.3,
      cx + side * w * 0.2,
      cy + h * 0.24,
      cx + side * w * 0.08,
      cy + h * 0.08,
    )
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(cx + side * w * 0.06, cy + h * 0.06)
    ctx.lineTo(cx + side * w * 0.3, cy + h * 0.5)
    ctx.lineTo(cx + side * w * 0.12, cy + h * 0.46)
    ctx.lineTo(cx + side * w * 0.02, cy + h * 0.14)
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.roundRect(cx - w * 0.09, cy - h * 0.14, w * 0.18, h * 0.28, Math.min(w, h) * 0.08)
  ctx.fillStyle = knot
  ctx.fill()
  ctx.stroke()
}

export function paintButterfly(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  fill: string,
  wing2: string = PALETTE.sun,
): void {
  ctx.strokeStyle = SOFT_INK
  ctx.lineWidth = Math.max(1, Math.min(w, h) * 0.035)
  for (const side of [-1, 1] as const) {
    ctx.beginPath()
    ctx.ellipse(cx + side * w * 0.22, cy - h * 0.14, w * 0.22, h * 0.26, side * 0.5, 0, TAU)
    ctx.fillStyle = fill
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(cx + side * w * 0.16, cy + h * 0.16, w * 0.15, h * 0.18, -side * 0.4, 0, TAU)
    ctx.fillStyle = wing2
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(cx + side * w * 0.24, cy - h * 0.16, w * 0.06, 0, TAU)
    ctx.fillStyle = 'rgba(255,255,255,0.75)'
    ctx.fill()
  }
  ctx.beginPath()
  ctx.ellipse(cx, cy, w * 0.05, h * 0.3, 0, 0, TAU)
  ctx.fillStyle = PALETTE.ink
  ctx.fill()
  ctx.lineCap = 'round'
  ctx.lineWidth = Math.max(1, Math.min(w, h) * 0.03)
  ctx.strokeStyle = PALETTE.ink
  for (const side of [-1, 1] as const) {
    ctx.beginPath()
    ctx.moveTo(cx, cy - h * 0.26)
    ctx.quadraticCurveTo(cx + side * w * 0.1, cy - h * 0.44, cx + side * w * 0.16, cy - h * 0.46)
    ctx.stroke()
  }
}

export function paintCherry(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  fruit: string = PALETTE.coral,
  leaf: string = PALETTE.mint,
): void {
  const r = Math.min(w, h) * 0.23
  ctx.lineCap = 'round'
  ctx.strokeStyle = PALETTE.mintDeep
  ctx.lineWidth = Math.max(1, r * 0.24)
  ctx.beginPath()
  ctx.moveTo(cx - w * 0.18, cy + h * 0.1)
  ctx.quadraticCurveTo(cx - w * 0.14, cy - h * 0.24, cx, cy - h * 0.36)
  ctx.moveTo(cx + w * 0.2, cy + h * 0.08)
  ctx.quadraticCurveTo(cx + w * 0.2, cy - h * 0.2, cx, cy - h * 0.36)
  ctx.stroke()
  ctx.strokeStyle = SOFT_INK
  ctx.lineWidth = Math.max(1, r * 0.14)
  for (const [fx, fy] of [
    [cx - w * 0.18, cy + h * 0.24],
    [cx + w * 0.2, cy + h * 0.2],
  ] as const) {
    ctx.beginPath()
    ctx.arc(fx, fy, r, 0, TAU)
    ctx.fillStyle = fruit
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(fx - r * 0.3, fy - r * 0.28, r * 0.24, 0, TAU)
    ctx.fillStyle = 'rgba(255,255,255,0.65)'
    ctx.fill()
  }
  ctx.beginPath()
  ctx.ellipse(cx + w * 0.1, cy - h * 0.34, w * 0.14, h * 0.07, -0.5, 0, TAU)
  ctx.fillStyle = leaf
  ctx.fill()
}

export function paintStrawberry(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  fruit: string = PALETTE.coral,
): void {
  const bw = w * 0.7
  const bh = h * 0.72
  ctx.beginPath()
  ctx.moveTo(cx, cy + h * 0.42)
  ctx.bezierCurveTo(
    cx - bw * 0.62,
    cy + bh * 0.16,
    cx - bw * 0.56,
    cy - bh * 0.44,
    cx - bw * 0.26,
    cy - bh * 0.44,
  )
  ctx.bezierCurveTo(cx - bw * 0.1, cy - bh * 0.44, cx, cy - bh * 0.36, cx, cy - bh * 0.3)
  ctx.bezierCurveTo(
    cx,
    cy - bh * 0.36,
    cx + bw * 0.1,
    cy - bh * 0.44,
    cx + bw * 0.26,
    cy - bh * 0.44,
  )
  ctx.bezierCurveTo(
    cx + bw * 0.56,
    cy - bh * 0.44,
    cx + bw * 0.62,
    cy + bh * 0.16,
    cx,
    cy + h * 0.42,
  )
  ctx.closePath()
  ctx.fillStyle = fruit
  ctx.fill()
  ctx.lineWidth = Math.max(1, Math.min(w, h) * 0.035)
  ctx.strokeStyle = SOFT_INK
  ctx.stroke()
  ctx.fillStyle = PALETTE.cream
  for (const [sx, sy] of [
    [-0.18, -0.08],
    [0.05, -0.02],
    [0.2, 0.08],
    [-0.06, 0.16],
    [0.08, 0.26],
    [-0.22, 0.14],
  ] as const) {
    ctx.beginPath()
    ctx.ellipse(cx + sx * w, cy + sy * h, w * 0.022, h * 0.034, 0.3, 0, TAU)
    ctx.fill()
  }
  ctx.fillStyle = PALETTE.mint
  for (let index = 0; index < 5; index += 1) {
    const angle = -Math.PI / 2 + (index - 2) * 0.62
    ctx.beginPath()
    ctx.ellipse(
      cx + Math.cos(angle) * w * 0.14,
      cy - h * 0.3 + Math.sin(angle) * h * 0.06,
      w * 0.13,
      h * 0.055,
      angle,
      0,
      TAU,
    )
    ctx.fill()
  }
}

export function paintCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  fill = '#ffffff',
): void {
  ctx.beginPath()
  ctx.ellipse(cx - w * 0.24, cy + h * 0.08, w * 0.2, h * 0.22, 0, 0, TAU)
  ctx.ellipse(cx - w * 0.02, cy - h * 0.08, w * 0.24, h * 0.3, 0, 0, TAU)
  ctx.ellipse(cx + w * 0.22, cy + h * 0.04, w * 0.2, h * 0.22, 0, 0, TAU)
  ctx.roundRect(cx - w * 0.36, cy + h * 0.04, w * 0.72, h * 0.26, h * 0.13)
  ctx.fillStyle = fill
  ctx.fill()
}

export function paintRainbow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
): void {
  const colors = [PALETTE.coral, PALETTE.sun, PALETTE.mint, PALETTE.sky, PALETTE.lavender]
  const outer = Math.min(w * 0.5, h * 0.95)
  const band = outer / colors.length
  ctx.lineCap = 'butt'
  colors.forEach((color, index) => {
    ctx.strokeStyle = color
    ctx.lineWidth = band
    ctx.beginPath()
    ctx.arc(cx, cy + h * 0.4, outer - band * (index + 0.5), Math.PI, 0)
    ctx.stroke()
  })
}

export function paintCrown(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  fill: string = PALETTE.sun,
): void {
  ctx.beginPath()
  ctx.moveTo(cx - w * 0.4, cy + h * 0.3)
  ctx.lineTo(cx - w * 0.44, cy - h * 0.18)
  ctx.lineTo(cx - w * 0.18, cy + h * 0.02)
  ctx.lineTo(cx, cy - h * 0.34)
  ctx.lineTo(cx + w * 0.18, cy + h * 0.02)
  ctx.lineTo(cx + w * 0.44, cy - h * 0.18)
  ctx.lineTo(cx + w * 0.4, cy + h * 0.3)
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
  ctx.lineJoin = 'round'
  ctx.lineWidth = Math.max(1, Math.min(w, h) * 0.06)
  ctx.strokeStyle = SOFT_INK
  ctx.stroke()
  const gem = Math.min(w, h) * 0.07
  for (const [gx, gy, color] of [
    [-0.22, 0.14, PALETTE.coral],
    [0, 0.16, PALETTE.sky],
    [0.22, 0.14, PALETTE.mint],
  ] as const) {
    ctx.beginPath()
    ctx.arc(cx + gx * w, cy + gy * h, gem, 0, TAU)
    ctx.fillStyle = color
    ctx.fill()
  }
}

export function paintSmile(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  fill: string = PALETTE.sun,
): void {
  const r = Math.min(w, h) / 2
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.86, 0, TAU)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.lineWidth = Math.max(1, r * 0.1)
  ctx.strokeStyle = SOFT_INK
  ctx.stroke()
  ctx.fillStyle = PALETTE.ink
  ctx.beginPath()
  ctx.arc(cx - r * 0.3, cy - r * 0.16, r * 0.11, 0, TAU)
  ctx.arc(cx + r * 0.3, cy - r * 0.16, r * 0.11, 0, TAU)
  ctx.fill()
  ctx.lineWidth = Math.max(1, r * 0.11)
  ctx.lineCap = 'round'
  ctx.strokeStyle = PALETTE.ink
  ctx.beginPath()
  ctx.arc(cx, cy + r * 0.06, r * 0.42, 0.18 * Math.PI, 0.82 * Math.PI)
  ctx.stroke()
  ctx.fillStyle = 'rgba(255,107,94,0.45)'
  ctx.beginPath()
  ctx.arc(cx - r * 0.52, cy + r * 0.14, r * 0.12, 0, TAU)
  ctx.arc(cx + r * 0.52, cy + r * 0.14, r * 0.12, 0, TAU)
  ctx.fill()
}

export function paintNote(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  fill: string = PALETTE.sky,
): void {
  ctx.strokeStyle = SOFT_INK
  ctx.lineWidth = Math.max(1, Math.min(w, h) * 0.05)
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.ellipse(cx - w * 0.16, cy + h * 0.22, w * 0.19, h * 0.14, -0.3, 0, TAU)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.roundRect(cx - w * 0.01, cy - h * 0.4, w * 0.09, h * 0.62, w * 0.04)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(cx + w * 0.08, cy - h * 0.38)
  ctx.quadraticCurveTo(cx + w * 0.36, cy - h * 0.28, cx + w * 0.3, cy - h * 0.04)
  ctx.quadraticCurveTo(cx + w * 0.26, cy - h * 0.2, cx + w * 0.08, cy - h * 0.22)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
}

export function paintLace(
  ctx: CanvasRenderingContext2D,
  left: number,
  top: number,
  w: number,
  h: number,
  color: string,
): void {
  const strip = h * 0.42
  const scallopW = Math.max(h * 0.5, h * 0.9)
  const count = Math.max(1, Math.round(w / scallopW))
  const step = w / count
  const radius = Math.min(step / 2, h - strip)
  ctx.fillStyle = color
  ctx.fillRect(left, top, w, strip)
  for (let index = 0; index < count; index += 1) {
    const x = left + step * (index + 0.5)
    ctx.beginPath()
    ctx.arc(x, top + strip, radius, 0, Math.PI)
    ctx.fillStyle = color
    ctx.fill()
    ctx.beginPath()
    ctx.arc(x, top + strip + radius * 0.45, Math.max(1, h * 0.06), 0, TAU)
    ctx.fillStyle = 'rgba(31,27,45,0.12)'
    ctx.fill()
  }
}

export function paintConfetti(
  ctx: CanvasRenderingContext2D,
  left: number,
  top: number,
  w: number,
  h: number,
  colors: string[],
  count = 26,
  seed = 7,
): void {
  const rand = seededRandom(seed + Math.round(left + top * 3 + w * 11))
  const unit = Math.min(w, h)
  for (let index = 0; index < count; index += 1) {
    const x = left + rand() * w
    const y = top + rand() * h
    const size = unit * (0.02 + rand() * 0.03)
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rand() * Math.PI)
    const color = colors[index % colors.length] ?? PALETTE.coral
    ctx.fillStyle = color
    const shape = index % 4
    if (shape === 0) {
      ctx.beginPath()
      ctx.arc(0, 0, size * 0.6, 0, TAU)
      ctx.fill()
    } else if (shape === 1) {
      ctx.fillRect(-size, -size * 0.34, size * 2, size * 0.68)
    } else if (shape === 2) {
      ctx.beginPath()
      ctx.moveTo(0, -size)
      ctx.lineTo(size * 0.85, size * 0.7)
      ctx.lineTo(-size * 0.85, size * 0.7)
      ctx.closePath()
      ctx.fill()
    } else {
      paintHeart(ctx, 0, 0, size * 2, size * 1.8, color, false)
    }
    ctx.restore()
  }
}

// ---------------------------------------------------------------------------
// Motif musiman: pohon natal, hadiah, salju, bola, kembang api
// ---------------------------------------------------------------------------

export function paintSnowflake(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  color: string,
): void {
  const r = Math.min(w, h) * 0.46
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = Math.max(1, r * 0.14)
  ctx.lineCap = 'round'
  for (let index = 0; index < 6; index += 1) {
    const angle = (Math.PI / 3) * index
    const dx = Math.cos(angle)
    const dy = Math.sin(angle)
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx + dx * r, cy + dy * r)
    ctx.stroke()
    for (const [at, spread] of [
      [0.55, 0.3],
      [0.8, 0.22],
    ] as const) {
      const baseX = cx + dx * r * at
      const baseY = cy + dy * r * at
      for (const side of [-1, 1] as const) {
        const branch = angle + (side * Math.PI) / 3
        ctx.beginPath()
        ctx.moveTo(baseX, baseY)
        ctx.lineTo(
          baseX + Math.cos(branch) * r * spread,
          baseY + Math.sin(branch) * r * spread,
        )
        ctx.stroke()
      }
    }
  }
  ctx.restore()
}

export function paintTree(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  fill: string,
  starFill: string = PALETTE.sun,
): void {
  const unit = Math.min(w, h)
  ctx.fillStyle = PALETTE.brown
  ctx.beginPath()
  ctx.roundRect(cx - w * 0.07, cy + h * 0.3, w * 0.14, h * 0.16, unit * 0.02)
  ctx.fill()

  ctx.fillStyle = fill
  const tiers: Array<[number, number, number]> = [
    [-0.04, 0.32, 0.44],
    [-0.22, 0.14, 0.36],
    [-0.38, -0.04, 0.28],
  ]
  for (const [top, base, half] of tiers) {
    ctx.beginPath()
    ctx.moveTo(cx, cy + h * top)
    ctx.lineTo(cx + w * half, cy + h * base)
    ctx.lineTo(cx - w * half, cy + h * base)
    ctx.closePath()
    ctx.fill()
  }

  const dots: Array<[number, number, string]> = [
    [-0.24, 0.2, PALETTE.coral],
    [0.18, 0.16, PALETTE.sun],
    [-0.1, 0.02, PALETTE.sky],
    [0.12, -0.2, PALETTE.coral],
    [-0.08, -0.24, PALETTE.sun],
  ]
  for (const [dx, dy, color] of dots) {
    ctx.beginPath()
    ctx.arc(cx + w * dx, cy + h * dy, unit * 0.026, 0, TAU)
    ctx.fillStyle = color
    ctx.fill()
  }

  paintStar(ctx, cx, cy - h * 0.4, unit * 0.18, unit * 0.18, starFill, {
    rotation: Math.PI / 2,
  })
}

export function paintGift(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  box: string,
  ribbon: string = PALETTE.sun,
): void {
  const unit = Math.min(w, h)
  ctx.fillStyle = box
  ctx.beginPath()
  ctx.roundRect(cx - w * 0.42, cy - w * 0.1, w * 0.84, h * 0.52, unit * 0.05)
  ctx.fill()
  ctx.beginPath()
  ctx.roundRect(cx - w * 0.47, cy - h * 0.28, w * 0.94, h * 0.2, unit * 0.04)
  ctx.fill()

  ctx.fillStyle = ribbon
  ctx.fillRect(cx - w * 0.07, cy - h * 0.1, w * 0.14, h * 0.52)
  ctx.fillRect(cx - w * 0.47, cy - h * 0.25, w * 0.94, h * 0.08)

  ctx.fillStyle = ribbon
  for (const side of [-1, 1] as const) {
    ctx.beginPath()
    ctx.ellipse(
      cx + side * w * 0.15,
      cy - h * 0.34,
      w * 0.16,
      h * 0.09,
      side * 0.4,
      0,
      TAU,
    )
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(cx, cy - h * 0.32, unit * 0.045, 0, TAU)
  ctx.fillStyle = ribbon
  ctx.fill()

  ctx.strokeStyle = 'rgba(31,27,45,0.28)'
  ctx.lineWidth = Math.max(1, unit * 0.02)
  ctx.strokeRect(cx - w * 0.42, cy - w * 0.1, w * 0.84, h * 0.52)
}

export function paintSnowman(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  snow: string = '#ffffff',
  scarf: string = PALETTE.coral,
): void {
  const unit = Math.min(w, h)
  const balls: Array<[number, number, number]> = [
    [0, 0.16, 0.3],
    [0, -0.06, 0.23],
    [0, -0.26, 0.17],
  ]
  for (const [dx, dy, r] of balls) {
    ctx.beginPath()
    ctx.arc(cx + w * dx, cy + h * dy, unit * r, 0, TAU)
    ctx.fillStyle = snow
    ctx.fill()
    ctx.lineWidth = Math.max(1, unit * 0.02)
    ctx.strokeStyle = 'rgba(31,27,45,0.18)'
    ctx.stroke()
  }

  ctx.fillStyle = PALETTE.ink
  for (const [dx, dy] of [
    [-0.03, -0.29],
    [0.03, -0.29],
  ] as const) {
    ctx.beginPath()
    ctx.arc(cx + w * dx, cy + h * dy, unit * 0.026, 0, TAU)
    ctx.fill()
  }
  for (const [dx, dy] of [
    [0, 0.02],
    [0, 0.1],
    [0, 0.18],
  ] as const) {
    ctx.beginPath()
    ctx.arc(cx + w * dx, cy + h * dy, unit * 0.022, 0, TAU)
    ctx.fill()
  }

  ctx.fillStyle = PALETTE.coral
  ctx.beginPath()
  ctx.moveTo(cx + w * 0.02, cy - h * 0.27)
  ctx.lineTo(cx + w * 0.16, cy - h * 0.24)
  ctx.lineTo(cx + w * 0.02, cy - h * 0.22)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = scarf
  ctx.beginPath()
  ctx.roundRect(cx - w * 0.17, cy - h * 0.14, w * 0.34, h * 0.06, unit * 0.02)
  ctx.fill()
  ctx.fillRect(cx + w * 0.08, cy - h * 0.14, w * 0.08, h * 0.13)

  ctx.fillStyle = PALETTE.ink
  ctx.beginPath()
  ctx.roundRect(cx - w * 0.2, cy - h * 0.43, w * 0.4, h * 0.04, unit * 0.01)
  ctx.fill()
  ctx.roundRect(cx - w * 0.13, cy - h * 0.49, w * 0.26, h * 0.08, unit * 0.02)
  ctx.fill()
}

export function paintOrnament(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  ball: string,
  cap: string = PALETTE.sun,
): void {
  const unit = Math.min(w, h)
  ctx.strokeStyle = cap
  ctx.lineWidth = Math.max(1, unit * 0.05)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(cx, cy - h * 0.48)
  ctx.lineTo(cx, cy - h * 0.34)
  ctx.stroke()

  ctx.fillStyle = cap
  ctx.beginPath()
  ctx.roundRect(cx - w * 0.07, cy - h * 0.35, w * 0.14, h * 0.08, unit * 0.02)
  ctx.fill()

  ctx.beginPath()
  ctx.arc(cx, cy + h * 0.06, unit * 0.32, 0, TAU)
  ctx.fillStyle = ball
  ctx.fill()

  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy + h * 0.06, unit * 0.32, 0, TAU)
  ctx.clip()
  ctx.fillStyle = 'rgba(255,255,255,0.35)'
  ctx.fillRect(cx - unit * 0.32, cy - h * 0.02, unit * 0.64, unit * 0.1)
  ctx.restore()

  ctx.beginPath()
  ctx.ellipse(cx - unit * 0.12, cy - h * 0.06, unit * 0.07, unit * 0.1, -0.6, 0, TAU)
  ctx.fillStyle = 'rgba(255,255,255,0.7)'
  ctx.fill()
}

export function paintFirework(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  color: string,
  color2: string = PALETTE.sun,
): void {
  const r = Math.min(w, h) * 0.42
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineWidth = Math.max(1, r * 0.07)
  for (let index = 0; index < 8; index += 1) {
    const angle = (Math.PI / 4) * index + 0.18
    ctx.strokeStyle = index % 2 === 0 ? color : color2
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(angle) * r * 0.22, cy + Math.sin(angle) * r * 0.22)
    ctx.lineTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r, Math.max(1, r * 0.06), 0, TAU)
    ctx.fillStyle = index % 2 === 0 ? color : color2
    ctx.fill()
  }
  paintSparkle(ctx, cx, cy, r * 0.5, r * 0.5, color2)
  ctx.restore()
}

export function paintPearl(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  fill = '#fffaf2',
): void {
  const r = Math.min(w, h) * 0.44
  ctx.save()
  const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r)
  grad.addColorStop(0, '#ffffff')
  grad.addColorStop(0.55, fill)
  grad.addColorStop(1, '#dfd2c0')
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, TAU)
  ctx.fillStyle = grad
  ctx.fill()
  ctx.strokeStyle = 'rgba(31,27,45,0.14)'
  ctx.lineWidth = Math.max(0.75, r * 0.08)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx - r * 0.3, cy - r * 0.3, r * 0.22, 0, TAU)
  ctx.fillStyle = 'rgba(255,255,255,0.88)'
  ctx.fill()
  ctx.restore()
}

export function paintBarcode(
  ctx: CanvasRenderingContext2D,
  left: number,
  top: number,
  w: number,
  h: number,
  color: string,
): void {
  ctx.save()
  ctx.fillStyle = color
  const bars = [2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1, 2, 1]
  const total = bars.reduce((sum, item) => sum + item + 1, 0)
  let x = left
  const unit = w / total
  for (const width of bars) {
    ctx.fillRect(x, top, Math.max(1, width * unit), h)
    x += (width + 1) * unit
  }
  ctx.restore()
}

export function paintPine(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  leaf = '#2d5a47',
  berry = '#d4af6a',
): void {
  const unit = Math.min(w, h)
  ctx.save()
  ctx.strokeStyle = leaf
  ctx.lineCap = 'round'
  ctx.lineWidth = Math.max(1.2, unit * 0.08)
  ctx.beginPath()
  ctx.moveTo(cx - w * 0.4, cy + h * 0.25)
  ctx.quadraticCurveTo(cx, cy - h * 0.05, cx + w * 0.4, cy - h * 0.22)
  ctx.stroke()
  for (let index = -3; index <= 3; index += 1) {
    const px = cx + (index / 3.5) * w * 0.34
    const py = cy - (index / 3.5) * h * 0.16
    ctx.beginPath()
    ctx.moveTo(px, py)
    ctx.lineTo(px - w * 0.12, py - h * 0.22)
    ctx.moveTo(px, py)
    ctx.lineTo(px + w * 0.08, py + h * 0.22)
    ctx.stroke()
  }
  for (const [bx, by] of [
    [-0.14, 0.08],
    [0.08, -0.05],
    [0.2, 0.06],
  ] as const) {
    ctx.beginPath()
    ctx.arc(cx + bx * w, cy + by * h, unit * 0.075, 0, TAU)
    ctx.fillStyle = berry
    ctx.fill()
  }
  ctx.restore()
}

export function paintChampagne(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  gold = '#d4af6a',
): void {
  const unit = Math.min(w, h)
  ctx.save()
  paintSparkle(ctx, cx, cy, unit * 0.68, unit * 0.68, gold)
  for (const [dx, dy, r] of [
    [-0.3, -0.22, 0.1],
    [0.32, -0.26, 0.08],
    [-0.24, 0.28, 0.07],
    [0.28, 0.24, 0.09],
  ] as const) {
    ctx.beginPath()
    ctx.arc(cx + dx * w, cy + dy * h, unit * r, 0, TAU)
    ctx.fillStyle = gold
    ctx.fill()
  }
  ctx.restore()
}

export function paintBear(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  fur = '#d4a373',
  blush = '#ff9ec4',
): void {
  const r = Math.min(w, h) * 0.36
  ctx.save()
  for (const side of [-1, 1] as const) {
    ctx.beginPath()
    ctx.arc(cx + side * r * 0.72, cy - r * 0.68, r * 0.34, 0, TAU)
    ctx.fillStyle = fur
    ctx.fill()
    ctx.beginPath()
    ctx.arc(cx + side * r * 0.72, cy - r * 0.68, r * 0.18, 0, TAU)
    ctx.fillStyle = '#f5e4d3'
    ctx.fill()
  }
  ctx.beginPath()
  ctx.ellipse(cx, cy + r * 0.08, r * 0.96, r * 0.86, 0, 0, TAU)
  ctx.fillStyle = fur
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(cx, cy + r * 0.24, r * 0.38, r * 0.28, 0, 0, TAU)
  ctx.fillStyle = '#fff5eb'
  ctx.fill()
  ctx.fillStyle = PALETTE.ink
  for (const side of [-1, 1] as const) {
    ctx.beginPath()
    ctx.arc(cx + side * r * 0.36, cy - r * 0.04, r * 0.1, 0, TAU)
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(cx + side * r * 0.56, cy + r * 0.18, r * 0.14, r * 0.09, 0, 0, TAU)
    ctx.fillStyle = blush
    ctx.fill()
    ctx.fillStyle = PALETTE.ink
  }
  ctx.beginPath()
  ctx.ellipse(cx, cy + r * 0.16, r * 0.12, r * 0.08, 0, 0, TAU)
  ctx.fill()
  ctx.restore()
}

export function paintBunny(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  fur = '#ffffff',
  earInner = '#ffb7c9',
): void {
  const r = Math.min(w, h) * 0.32
  ctx.save()
  ctx.strokeStyle = 'rgba(31,27,45,0.16)'
  ctx.lineWidth = Math.max(1, r * 0.08)
  for (const side of [-1, 1] as const) {
    ctx.beginPath()
    ctx.ellipse(cx + side * r * 0.42, cy - r * 0.88, r * 0.26, r * 0.58, side * 0.12, 0, TAU)
    ctx.fillStyle = fur
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(cx + side * r * 0.42, cy - r * 0.88, r * 0.13, r * 0.38, side * 0.12, 0, TAU)
    ctx.fillStyle = earInner
    ctx.fill()
  }
  ctx.beginPath()
  ctx.ellipse(cx, cy + r * 0.24, r * 0.94, r * 0.82, 0, 0, TAU)
  ctx.fillStyle = fur
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = PALETTE.ink
  for (const side of [-1, 1] as const) {
    ctx.beginPath()
    ctx.arc(cx + side * r * 0.36, cy + r * 0.12, r * 0.09, 0, TAU)
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(cx + side * r * 0.54, cy + r * 0.32, r * 0.14, r * 0.08, 0, 0, TAU)
    ctx.fillStyle = earInner
    ctx.fill()
    ctx.fillStyle = PALETTE.ink
  }
  ctx.beginPath()
  ctx.arc(cx, cy + r * 0.28, r * 0.07, 0, TAU)
  ctx.fillStyle = PALETTE.coral
  ctx.fill()
  ctx.restore()
}

export function paintKitty(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  fur = '#fff4d9',
  earInner = '#ff9ec4',
): void {
  const r = Math.min(w, h) * 0.35
  ctx.save()
  ctx.strokeStyle = 'rgba(31,27,45,0.16)'
  ctx.lineWidth = Math.max(1, r * 0.07)
  for (const side of [-1, 1] as const) {
    ctx.beginPath()
    ctx.moveTo(cx + side * r * 0.26, cy - r * 0.62)
    ctx.lineTo(cx + side * r * 0.82, cy - r * 0.95)
    ctx.lineTo(cx + side * r * 0.86, cy - r * 0.24)
    ctx.closePath()
    ctx.fillStyle = fur
    ctx.fill()
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.ellipse(cx, cy + r * 0.12, r * 0.95, r * 0.82, 0, 0, TAU)
  ctx.fillStyle = fur
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = PALETTE.ink
  for (const side of [-1, 1] as const) {
    ctx.beginPath()
    ctx.arc(cx + side * r * 0.36, cy + r * 0.04, r * 0.09, 0, TAU)
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(cx + side * r * 0.56, cy + r * 0.24, r * 0.14, r * 0.08, 0, 0, TAU)
    ctx.fillStyle = earInner
    ctx.fill()
    ctx.fillStyle = PALETTE.ink
  }
  ctx.beginPath()
  ctx.arc(cx, cy + r * 0.2, r * 0.07, 0, TAU)
  ctx.fillStyle = PALETTE.coral
  ctx.fill()
  ctx.restore()
}

export function paintPaw(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  pad = '#ff9ec4',
): void {
  const r = Math.min(w, h) * 0.26
  ctx.save()
  ctx.fillStyle = pad
  ctx.beginPath()
  ctx.ellipse(cx, cy + r * 0.4, r * 0.95, r * 0.72, 0, 0, TAU)
  ctx.fill()
  for (const [dx, dy, tr] of [
    [-0.95, -0.36, 0.34],
    [-0.34, -0.78, 0.36],
    [0.34, -0.78, 0.36],
    [0.95, -0.36, 0.34],
  ] as const) {
    ctx.beginPath()
    ctx.ellipse(cx + dx * r, cy + dy * r, r * tr, r * tr * 1.15, 0, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

// ---------------------------------------------------------------------------
// Pola latar
// ---------------------------------------------------------------------------

export function paintPattern(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  spec: PatternSpec,
): void {
  const unit = (Math.min(width, height) / 600) * (spec.scale ?? 1)
  ctx.save()
  ctx.fillStyle = spec.base
  ctx.fillRect(0, 0, width, height)
  const color = spec.color
  const color2 = spec.color2 ?? color

  switch (spec.kind) {
    case 'gingham': {
      const cell = 44 * unit
      ctx.globalAlpha *= 0.42
      ctx.fillStyle = color
      for (let x = 0; x < width + cell; x += cell * 2) ctx.fillRect(x, 0, cell, height)
      for (let y = 0; y < height + cell; y += cell * 2) ctx.fillRect(0, y, width, cell)
      break
    }
    case 'plaid': {
      const band = 64 * unit
      const gap = 118 * unit
      ctx.globalAlpha *= 0.34
      ctx.fillStyle = color
      for (let x = 0; x < width + band; x += gap) ctx.fillRect(x, 0, band, height)
      for (let y = 0; y < height + band; y += gap) ctx.fillRect(0, y, width, band)
      ctx.globalAlpha = 0.75
      ctx.fillStyle = color2
      const thin = Math.max(1, 3 * unit)
      for (let x = gap * 0.5; x < width; x += gap) ctx.fillRect(x, 0, thin, height)
      for (let y = gap * 0.5; y < height; y += gap) ctx.fillRect(0, y, width, thin)
      break
    }
    case 'stripes': {
      const period = 76 * unit
      ctx.translate(width / 2, height / 2)
      ctx.rotate(((spec.angle ?? 45) * Math.PI) / 180)
      const span = Math.hypot(width, height)
      ctx.fillStyle = color
      for (let x = -span; x < span; x += period) {
        ctx.fillRect(x, -span, period * 0.5, span * 2)
      }
      if (spec.color2) {
        ctx.fillStyle = spec.color2
        const thin = Math.max(1, 5 * unit)
        for (let x = -span + period * 0.66; x < span; x += period) {
          ctx.fillRect(x, -span, thin, span * 2)
        }
      }
      break
    }
    case 'dots': {
      const step = 46 * unit
      const radius = 8 * unit
      ctx.fillStyle = color
      for (let y = -step, row = 0; y < height + step; y += step, row += 1) {
        for (let x = -step; x < width + step; x += step) {
          const shift = row % 2 === 0 ? 0 : step / 2
          ctx.beginPath()
          ctx.arc(x + shift, y, radius, 0, TAU)
          ctx.fill()
        }
      }
      break
    }
    case 'checker': {
      const cell = 42 * unit
      ctx.fillStyle = color
      for (let y = 0, row = 0; y < height + cell; y += cell, row += 1) {
        for (let x = 0, col = 0; x < width + cell; x += cell, col += 1) {
          if ((row + col) % 2 === 0) ctx.fillRect(x, y, cell, cell)
        }
      }
      break
    }
    case 'hearts': {
      const step = 74 * unit
      ctx.globalAlpha *= 0.5
      for (let y = -step, row = 0; y < height + step; y += step, row += 1) {
        for (let x = -step; x < width + step; x += step) {
          const shift = row % 2 === 0 ? 0 : step / 2
          const alt = (row + Math.round(x / step)) % 3 === 0
          paintHeart(ctx, x + shift, y, 30 * unit, 28 * unit, alt ? color2 : color, false)
        }
      }
      break
    }
    case 'clouds': {
      const step = 150 * unit
      ctx.globalAlpha *= 0.85
      for (let y = -step, row = 0; y < height + step; y += step, row += 1) {
        for (let x = -step; x < width + step; x += step) {
          const shift = row % 2 === 0 ? 0 : step / 2
          const alt = (row + Math.round(x / step)) % 3 === 0
          paintCloud(ctx, x + shift, y, 110 * unit, 66 * unit, alt ? color2 : color)
        }
      }
      break
    }
    case 'stars': {
      const step = 68 * unit
      const rand = seededRandom(19)
      for (let y = 0; y < height + step; y += step) {
        for (let x = 0; x < width + step; x += step) {
          const px = x + rand() * step * 0.7
          const py = y + rand() * step * 0.7
          const size = (10 + rand() * 14) * unit
          ctx.globalAlpha = 0.35 + rand() * 0.55
          if (rand() > 0.45) paintSparkle(ctx, px, py, size * 1.6, size * 1.6, color)
          else paintStar(ctx, px, py, size, size, rand() > 0.5 ? color : color2)
        }
      }
      ctx.globalAlpha = 1
      break
    }
    case 'rainbow': {
      const bands = [PALETTE.coral, PALETTE.sun, PALETTE.mint, PALETTE.sky, PALETTE.lavender]
      const bandH = Math.max(8, 44 * unit)
      ctx.translate(width / 2, height / 2)
      ctx.rotate(((spec.angle ?? 0) * Math.PI) / 180)
      const span = Math.hypot(width, height)
      ctx.fillStyle = color
      ctx.fillRect(-span, -span, span * 2, span * 2)
      const cycle = bandH * bands.length
      ctx.globalAlpha = 0.86
      for (let y = -span; y < span; y += cycle) {
        bands.forEach((bandColor, index) => {
          ctx.fillStyle = bandColor
          ctx.fillRect(-span, y + index * bandH, span * 2, bandH)
        })
      }
      break
    }
    case 'rays': {
      const cx = width * 0.5
      const cy = height * 0.34
      const count = 18
      ctx.fillStyle = color
      ctx.globalAlpha *= 0.5
      const outer = Math.hypot(width, height) * 1.2
      for (let index = 0; index < count; index += 2) {
        const start = (TAU / count) * index
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.lineTo(cx + Math.cos(start) * outer, cy + Math.sin(start) * outer)
        ctx.lineTo(
          cx + Math.cos(start + TAU / count) * outer,
          cy + Math.sin(start + TAU / count) * outer,
        )
        ctx.closePath()
        ctx.fill()
      }
      break
    }
    case 'waves': {
      const period = 120 * unit
      const amp = 12 * unit
      const band = 54 * unit
      ctx.strokeStyle = color
      ctx.lineWidth = Math.max(2, 12 * unit)
      ctx.lineJoin = 'round'
      for (let y = -band; y < height + band; y += band) {
        ctx.beginPath()
        for (let x = -period; x <= width + period; x += 8 * unit) {
          const py = y + Math.sin((x / period) * TAU + y * 0.02) * amp
          if (x === -period) ctx.moveTo(x, py)
          else ctx.lineTo(x, py)
        }
        ctx.stroke()
      }
      break
    }
    case 'grid': {
      const step = 48 * unit
      ctx.strokeStyle = color
      ctx.lineWidth = Math.max(1, 2 * unit)
      for (let x = step; x < width; x += step) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, height)
        ctx.stroke()
      }
      for (let y = step; y < height; y += step) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(width, y)
        ctx.stroke()
      }
      break
    }
  }
  ctx.restore()
}

/** Perkiraan CSS untuk swatch latar di panel; hasil kanvas tetap memakai paintPattern. */
export function patternPreviewCss(spec: PatternSpec): string {
  const c = spec.color
  const c2 = spec.color2 ?? spec.color
  switch (spec.kind) {
    case 'gingham':
      return `repeating-linear-gradient(0deg, ${c}66 0 6px, transparent 6px 12px), repeating-linear-gradient(90deg, ${c}66 0 6px, transparent 6px 12px), ${spec.base}`
    case 'plaid':
      return `repeating-linear-gradient(0deg, ${c2}cc 0 1px, transparent 1px 14px), repeating-linear-gradient(90deg, ${c2}cc 0 1px, transparent 1px 14px), repeating-linear-gradient(0deg, ${c}55 0 7px, transparent 7px 14px), repeating-linear-gradient(90deg, ${c}55 0 7px, transparent 7px 14px), ${spec.base}`
    case 'stripes':
      return `repeating-linear-gradient(${45 + (spec.angle ?? 0)}deg, ${c} 0 6px, ${spec.base} 6px 12px)`
    case 'dots':
      return `radial-gradient(${c} 22%, transparent 23%) 0 0/12px 12px, ${spec.base}`
    case 'checker':
      return `conic-gradient(${c} 25%, ${spec.base} 0 50%, ${c} 0 75%, ${spec.base} 0) 0 0/14px 14px`
    case 'hearts':
      return `radial-gradient(${c} 26%, transparent 27%) 0 0/14px 14px, radial-gradient(${c2} 20%, transparent 21%) 7px 7px/14px 14px, ${spec.base}`
    case 'clouds':
      return `radial-gradient(${c} 38%, transparent 39%) 0 0/22px 16px, radial-gradient(${c2} 30%, transparent 31%) 11px 8px/22px 16px, ${spec.base}`
    case 'stars':
      return `radial-gradient(${c} 22%, transparent 23%) 0 0/16px 16px, radial-gradient(${c2} 14%, transparent 15%) 8px 8px/16px 16px, ${spec.base}`
    case 'rainbow':
      return `repeating-linear-gradient(${spec.angle ?? 0}deg, ${PALETTE.coral} 0 8px, ${PALETTE.sun} 8px 16px, ${PALETTE.mint} 16px 24px, ${PALETTE.sky} 24px 32px, ${PALETTE.lavender} 32px 40px, ${c} 40px 48px)`
    case 'rays':
      return `repeating-conic-gradient(from 0deg at 50% 34%, ${c} 0 10deg, ${spec.base} 10deg 20deg)`
    case 'waves':
      return `repeating-linear-gradient(0deg, ${c} 0 2px, transparent 2px 9px), ${spec.base}`
    case 'grid':
      return `repeating-linear-gradient(0deg, ${c} 0 1px, transparent 1px 12px), repeating-linear-gradient(90deg, ${c} 0 1px, transparent 1px 12px), ${spec.base}`
    default:
      return spec.base
  }
}
