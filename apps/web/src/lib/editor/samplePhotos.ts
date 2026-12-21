const SIZE = 480
const TAU = Math.PI * 2

type Ctx = CanvasRenderingContext2D

function circle(ctx: Ctx, x: number, y: number, r: number, fill: string): void {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fill()
}

function roundRect(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
): void {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
}

interface FriendSpec {
  x: number
  y: number
  scale: number
  skin: string
  hair: string
  shirt: string
  ears?: 'bunny' | 'bear'
  bun?: boolean
}

function drawFriend(ctx: Ctx, spec: FriendSpec): void {
  const s = spec.scale
  ctx.save()
  ctx.translate(spec.x, spec.y)
  // Badan
  roundRect(ctx, -58 * s, 52 * s, 116 * s, 120 * s, 46 * s, spec.shirt)
  // Leher
  roundRect(ctx, -16 * s, 34 * s, 32 * s, 28 * s, 10 * s, spec.skin)
  if (spec.ears === 'bunny') {
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(side * 26 * s, -84 * s)
      ctx.rotate(side * 0.18)
      roundRect(ctx, -13 * s, -52 * s, 26 * s, 82 * s, 13 * s, spec.hair)
      roundRect(ctx, -6 * s, -40 * s, 12 * s, 54 * s, 6 * s, '#ffd0dc')
      ctx.restore()
    }
  } else if (spec.ears === 'bear') {
    for (const side of [-1, 1]) {
      circle(ctx, side * 46 * s, -52 * s, 22 * s, spec.hair)
      circle(ctx, side * 46 * s, -52 * s, 11 * s, '#f6c9a8')
    }
  }
  // Kepala
  circle(ctx, 0, -18 * s, 58 * s, spec.skin)
  // Rambut
  ctx.fillStyle = spec.hair
  ctx.beginPath()
  ctx.arc(0, -22 * s, 60 * s, Math.PI * 1.04, Math.PI * 1.96)
  ctx.quadraticCurveTo(36 * s, -26 * s, 0, -34 * s)
  ctx.quadraticCurveTo(-36 * s, -26 * s, -58 * s, -6 * s)
  ctx.closePath()
  ctx.fill()
  if (spec.bun) circle(ctx, 0, -86 * s, 26 * s, spec.hair)
  // Mata
  for (const side of [-1, 1]) {
    circle(ctx, side * 22 * s, -12 * s, 6 * s, '#1f1b2d')
    circle(ctx, side * 22 * s - 2 * s, -14 * s, 2 * s, '#ffffff')
  }
  // Pipi
  ctx.globalAlpha = 0.55
  circle(ctx, -34 * s, 4 * s, 9 * s, '#ff8a9e')
  circle(ctx, 34 * s, 4 * s, 9 * s, '#ff8a9e')
  ctx.globalAlpha = 1
  // Senyum
  ctx.strokeStyle = '#1f1b2d'
  ctx.lineWidth = 4.5 * s
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(0, 6 * s, 13 * s, 0.25 * Math.PI, 0.75 * Math.PI)
  ctx.stroke()
  ctx.restore()
}

function drawSunset(ctx: Ctx): void {
  const sky = ctx.createLinearGradient(0, 0, 0, SIZE)
  sky.addColorStop(0, '#ffd6a5')
  sky.addColorStop(0.55, '#ff9a8b')
  sky.addColorStop(1, '#f76c7f')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, SIZE, SIZE)
  circle(ctx, 340, 130, 64, '#ffe08a')
  circle(ctx, 340, 130, 92, 'rgba(255,224,138,0.35)')
  ctx.fillStyle = '#e8607a'
  ctx.beginPath()
  ctx.moveTo(0, 360)
  ctx.quadraticCurveTo(120, 300, 250, 352)
  ctx.quadraticCurveTo(370, 398, 480, 340)
  ctx.lineTo(480, 480)
  ctx.lineTo(0, 480)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#c94d69'
  ctx.beginPath()
  ctx.moveTo(0, 402)
  ctx.quadraticCurveTo(160, 360, 300, 408)
  ctx.quadraticCurveTo(400, 436, 480, 410)
  ctx.lineTo(480, 480)
  ctx.lineTo(0, 480)
  ctx.closePath()
  ctx.fill()
  drawFriend(ctx, {
    x: 170,
    y: 250,
    scale: 1,
    skin: '#ffd9c2',
    hair: '#422b3d',
    shirt: '#fff1d6',
    bun: true,
  })
  drawFriend(ctx, {
    x: 320,
    y: 264,
    scale: 0.94,
    skin: '#c98a64',
    hair: '#1f1b2d',
    shirt: '#57c7a3',
  })
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.beginPath()
  ctx.ellipse(240, 120, 60, 26, 0, 0, TAU)
  ctx.ellipse(285, 108, 40, 22, 0, 0, TAU)
  ctx.ellipse(198, 110, 34, 20, 0, 0, TAU)
  ctx.fill()
}

function drawGarden(ctx: Ctx): void {
  const sky = ctx.createLinearGradient(0, 0, 0, SIZE)
  sky.addColorStop(0, '#c9f0ff')
  sky.addColorStop(0.62, '#e8fbef')
  sky.addColorStop(1, '#b8eccf')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, SIZE, SIZE)
  circle(ctx, 96, 90, 44, '#fff1a8')
  for (const [x, y, r] of [
    [360, 84, 34],
    [398, 100, 26],
    [326, 102, 24],
  ] as const) {
    circle(ctx, x, y, r, '#ffffff')
  }
  // Pohon
  roundRect(ctx, 388, 190, 22, 190, 10, '#a9714b')
  circle(ctx, 398, 172, 70, '#57c7a3')
  circle(ctx, 350, 200, 46, '#46b08e')
  circle(ctx, 440, 206, 44, '#6fd3b2')
  // Bukit
  ctx.fillStyle = '#8fd9b6'
  ctx.beginPath()
  ctx.moveTo(0, 372)
  ctx.quadraticCurveTo(150, 316, 300, 368)
  ctx.quadraticCurveTo(400, 396, 480, 360)
  ctx.lineTo(480, 480)
  ctx.lineTo(0, 480)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#6fc7a1'
  ctx.fillRect(0, 420, SIZE, 60)
  drawFriend(ctx, {
    x: 190,
    y: 252,
    scale: 1.02,
    skin: '#ffe0cc',
    hair: '#b96a4b',
    shirt: '#ff9ec4',
    ears: 'bunny',
  })
  drawFriend(ctx, {
    x: 318,
    y: 272,
    scale: 0.9,
    skin: '#f2c19c',
    hair: '#3a2d4a',
    shirt: '#ffc857',
  })
  // Bunga
  for (const [x, y, color] of [
    [60, 430, '#ff9ec4'],
    [110, 448, '#ffc857'],
    [380, 450, '#ffffff'],
    [430, 434, '#ff6b5e'],
  ] as const) {
    circle(ctx, x, y, 13, color)
    circle(ctx, x, y, 5, '#fff1a8')
  }
}

function drawBeach(ctx: Ctx): void {
  const sky = ctx.createLinearGradient(0, 0, 0, 300)
  sky.addColorStop(0, '#79c3ff')
  sky.addColorStop(1, '#cdefff')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, SIZE, 300)
  circle(ctx, 380, 84, 46, '#ffd866')
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.ellipse(130, 88, 52, 22, 0, 0, TAU)
  ctx.ellipse(176, 78, 36, 20, 0, 0, TAU)
  ctx.ellipse(90, 80, 28, 17, 0, 0, TAU)
  ctx.fill()
  ctx.fillStyle = '#3fa6d8'
  ctx.fillRect(0, 290, SIZE, 110)
  ctx.fillStyle = '#5fc0e8'
  for (let index = 0; index < 5; index += 1) {
    ctx.beginPath()
    ctx.ellipse(60 + index * 100, 312 + (index % 2) * 14, 44, 7, 0, 0, TAU)
    ctx.fill()
  }
  ctx.fillStyle = '#ffe3ad'
  ctx.beginPath()
  ctx.moveTo(0, 392)
  ctx.quadraticCurveTo(160, 360, 320, 396)
  ctx.quadraticCurveTo(410, 414, 480, 392)
  ctx.lineTo(480, 480)
  ctx.lineTo(0, 480)
  ctx.closePath()
  ctx.fill()
  // Payung
  ctx.strokeStyle = '#8a5a3c'
  ctx.lineWidth = 8
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(96, 388)
  ctx.lineTo(96, 236)
  ctx.stroke()
  ctx.fillStyle = '#ff6b5e'
  ctx.beginPath()
  ctx.moveTo(20, 250)
  ctx.quadraticCurveTo(96, 176, 172, 250)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#fff8f0'
  ctx.beginPath()
  ctx.moveTo(96, 250)
  ctx.quadraticCurveTo(134, 196, 172, 250)
  ctx.closePath()
  ctx.fill()
  drawFriend(ctx, {
    x: 250,
    y: 280,
    scale: 0.96,
    skin: '#f7c59f',
    hair: '#5b3a29',
    shirt: '#5ba8ff',
  })
  drawFriend(ctx, {
    x: 372,
    y: 296,
    scale: 0.88,
    skin: '#ffd9c2',
    hair: '#1f1b2d',
    shirt: '#ffc857',
    bun: true,
  })
  circle(ctx, 440, 440, 20, '#ff9ec4')
  circle(ctx, 440, 440, 8, '#fff1d6')
}

function drawStudio(ctx: Ctx): void {
  const bg = ctx.createLinearGradient(0, 0, SIZE, SIZE)
  bg.addColorStop(0, '#d9ccff')
  bg.addColorStop(1, '#ffd0e2')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, SIZE, SIZE)
  ctx.fillStyle = 'rgba(255,255,255,0.65)'
  for (const [x, y, r] of [
    [70, 80, 16],
    [140, 140, 8],
    [400, 90, 14],
    [360, 60, 6],
    [430, 190, 9],
  ] as const) {
    ctx.beginPath()
    ctx.moveTo(x, y - r)
    ctx.quadraticCurveTo(x, y, x + r, y)
    ctx.quadraticCurveTo(x, y, x, y + r)
    ctx.quadraticCurveTo(x, y, x - r, y)
    ctx.quadraticCurveTo(x, y, x, y - r)
    ctx.fill()
  }
  circle(ctx, 240, 250, 190, 'rgba(255,255,255,0.45)')
  drawFriend(ctx, {
    x: 178,
    y: 256,
    scale: 1.02,
    skin: '#ffd9c2',
    hair: '#2f2540',
    shirt: '#ff6b5e',
    ears: 'bear',
  })
  drawFriend(ctx, {
    x: 316,
    y: 268,
    scale: 0.96,
    skin: '#c98a64',
    hair: '#3d2a1e',
    shirt: '#57c7a3',
    ears: 'bear',
  })
  // Hati kecil
  ctx.fillStyle = '#ff6b5e'
  ctx.save()
  ctx.translate(244, 92)
  ctx.beginPath()
  ctx.moveTo(0, 16)
  ctx.bezierCurveTo(-30, -8, -16, -30, 0, -14)
  ctx.bezierCurveTo(16, -30, 30, -8, 0, 16)
  ctx.fill()
  ctx.restore()
}

const PAINTERS: Array<(ctx: Ctx) => void> = [drawSunset, drawGarden, drawBeach, drawStudio]

const canvasCache = new Map<number, HTMLCanvasElement>()
const urlCache = new Map<number, string>()

export function getSamplePhotoCanvas(index: number): HTMLCanvasElement {
  const slot = ((index % PAINTERS.length) + PAINTERS.length) % PAINTERS.length
  const cached = canvasCache.get(slot)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.imageSmoothingEnabled = true
    PAINTERS[slot]?.(ctx)
  }
  canvasCache.set(slot, canvas)
  return canvas
}

/** Foto contoh prosedural untuk pratinjau frame dan filter di editor. */
export function getSamplePhotos(count: number): HTMLCanvasElement[] {
  return Array.from({ length: count }, (_, index) => getSamplePhotoCanvas(index))
}

export function getSamplePhotoDataUrl(index = 0): string {
  const slot = ((index % PAINTERS.length) + PAINTERS.length) % PAINTERS.length
  const cached = urlCache.get(slot)
  if (cached) return cached
  const url = getSamplePhotoCanvas(slot).toDataURL('image/jpeg', 0.86)
  urlCache.set(slot, url)
  return url
}
