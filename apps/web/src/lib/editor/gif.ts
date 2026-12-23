/**
 * Encoder GIF89a mandiri (tanpa dependensi eksternal) dengan palet tetap
 * 252 warna (kubus RGB 6x7x6) + error diffusion Floyd-Steinberg.
 *
 * Cukup untuk animasi pendek hasil photobooth: setiap frame adalah ImageData
 * penuh berukuran sama dan diputar berulang (loop tak terbatas).
 */

const R_LEVELS = [0, 51, 102, 153, 204, 255] as const
const G_LEVELS = [0, 43, 85, 128, 170, 213, 255] as const
const B_LEVELS = R_LEVELS
const PALETTE_SIZE = 256

const PALETTE: Uint8Array = (() => {
  const table = new Uint8Array(PALETTE_SIZE * 3)
  let index = 0
  for (const r of R_LEVELS) {
    for (const g of G_LEVELS) {
      for (const b of B_LEVELS) {
        table[index * 3] = r
        table[index * 3 + 1] = g
        table[index * 3 + 2] = b
        index += 1
      }
    }
  }
  const grays = [0, 85, 170, 255]
  while (index < PALETTE_SIZE) {
    const gray = grays[index - 252] ?? 0
    table[index * 3] = gray
    table[index * 3 + 1] = gray
    table[index * 3 + 2] = gray
    index += 1
  }
  return table
})()

export interface GifFrameInput {
  /** RGBA atau RGB; alpha < 255 dikomposisikan ke putih. */
  data: Uint8ClampedArray | Uint8Array
  width: number
  height: number
}

export interface EncodeGifOptions {
  /** Jeda antar frame dalam milidetik (dibulatkan ke 1/100 detik, minimal 20 ms). */
  delayMs?: number
  /** 0 berarti berulang selamanya. */
  loop?: number
}

/** Kuantisasi RGBA ke indeks palet 0..251 dengan dithering Floyd-Steinberg. */
export function quantizeRgbaToPalette(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
): Uint8Array {
  const out = new Uint8Array(width * height)
  const curR = new Float32Array(width + 2)
  const curG = new Float32Array(width + 2)
  const curB = new Float32Array(width + 2)
  const nextR = new Float32Array(width + 2)
  const nextG = new Float32Array(width + 2)
  const nextB = new Float32Array(width + 2)

  for (let y = 0; y < height; y += 1) {
    nextR.fill(0)
    nextG.fill(0)
    nextB.fill(0)
    const rowBase = y * width
    for (let x = 0; x < width; x += 1) {
      const p = (rowBase + x) * 4
      const alpha = data[p + 3] ?? 255
      const inv = 255 - alpha
      // Komposisi ke putih untuk piksel transparan.
      const srcR = ((data[p] ?? 0) * alpha + 255 * inv) / 255
      const srcG = ((data[p + 1] ?? 0) * alpha + 255 * inv) / 255
      const srcB = ((data[p + 2] ?? 0) * alpha + 255 * inv) / 255

      const r = Math.min(255, Math.max(0, srcR + (curR[x + 1] ?? 0)))
      const g = Math.min(255, Math.max(0, srcG + (curG[x + 1] ?? 0)))
      const b = Math.min(255, Math.max(0, srcB + (curB[x + 1] ?? 0)))

      const ri = Math.round((r * 5) / 255)
      const gi = Math.round((g * 6) / 255)
      const bi = Math.round((b * 5) / 255)
      const pr = R_LEVELS[ri] ?? 0
      const pg = G_LEVELS[gi] ?? 0
      const pb = B_LEVELS[bi] ?? 0
      out[rowBase + x] = (ri * 7 + gi) * 6 + bi

      const er = r - pr
      const eg = g - pg
      const eb = b - pb

      // Sebar error ke kanan, kiri-bawah, bawah, kanan-bawah.
      const right = x + 2
      curR[right] = (curR[right] ?? 0) + (er * 7) / 16
      curG[right] = (curG[right] ?? 0) + (eg * 7) / 16
      curB[right] = (curB[right] ?? 0) + (eb * 7) / 16

      const downLeft = x
      const down = x + 1
      const downRight = x + 2
      nextR[downLeft] = (nextR[downLeft] ?? 0) + (er * 3) / 16
      nextG[downLeft] = (nextG[downLeft] ?? 0) + (eg * 3) / 16
      nextB[downLeft] = (nextB[downLeft] ?? 0) + (eb * 3) / 16

      nextR[down] = (nextR[down] ?? 0) + (er * 5) / 16
      nextG[down] = (nextG[down] ?? 0) + (eg * 5) / 16
      nextB[down] = (nextB[down] ?? 0) + (eb * 5) / 16

      nextR[downRight] = (nextR[downRight] ?? 0) + er / 16
      nextG[downRight] = (nextG[downRight] ?? 0) + eg / 16
      nextB[downRight] = (nextB[downRight] ?? 0) + eb / 16
    }
    curR.set(nextR)
    curG.set(nextG)
    curB.set(nextB)
  }
  return out
}

/** Encode indeks piksel menjadi aliran kode LZW GIF (tanpa framing sub-block). */
function lzwEncode(indices: Uint8Array, minCodeSize: number): Uint8Array {
  const clearCode = 1 << minCodeSize
  const eoiCode = clearCode + 1
  const bytes: number[] = []
  let bitBuffer = 0
  let bitCount = 0

  const emit = (code: number, size: number): void => {
    bitBuffer |= code << bitCount
    bitCount += size
    while (bitCount >= 8) {
      bytes.push(bitBuffer & 0xff)
      bitBuffer >>>= 8
      bitCount -= 8
    }
  }

  let codeSize = minCodeSize + 1
  let nextCode = eoiCode + 1
  const dict = new Map<number, number>()
  emit(clearCode, codeSize)

  if (indices.length === 0) {
    emit(eoiCode, codeSize)
    if (bitCount > 0) bytes.push(bitBuffer & 0xff)
    return Uint8Array.from(bytes)
  }

  let prefix = indices[0] ?? 0
  for (let i = 1; i < indices.length; i += 1) {
    const k = indices[i] ?? 0
    const key = (prefix << 8) | k
    const found = dict.get(key)
    if (found !== undefined) {
      prefix = found
      continue
    }
    emit(prefix, codeSize)
    if (nextCode < 4096) {
      dict.set(key, nextCode)
      nextCode += 1
      // Encoder satu kode di depan decoder: naikkan lebar kode saat kode
      // berikutnya sudah melewati batas 2^codeSize.
      if (nextCode === (1 << codeSize) + 1 && codeSize < 12) {
        codeSize += 1
      }
    } else {
      emit(clearCode, codeSize)
      dict.clear()
      nextCode = eoiCode + 1
      codeSize = minCodeSize + 1
    }
    prefix = k
  }
  emit(prefix, codeSize)
  emit(eoiCode, codeSize)
  if (bitCount > 0) bytes.push(bitBuffer & 0xff)
  return Uint8Array.from(bytes)
}

function writeSubBlocks(target: number[], data: Uint8Array): void {
  let offset = 0
  while (offset < data.length) {
    const size = Math.min(255, data.length - offset)
    target.push(size)
    for (let i = 0; i < size; i += 1) {
      target.push(data[offset + i] ?? 0)
    }
    offset += size
  }
  target.push(0)
}

/** Encode daftar frame RGBA menjadi file GIF89a lengkap. */
export function encodeGif(frames: GifFrameInput[], options: EncodeGifOptions = {}): Uint8Array {
  if (frames.length === 0) throw new Error('GIF membutuhkan minimal satu frame.')
  const width = frames[0]?.width ?? 0
  const height = frames[0]?.height ?? 0
  if (width <= 0 || height <= 0) throw new Error('Ukuran frame GIF tidak valid.')
  for (const frame of frames) {
    if (frame.width !== width || frame.height !== height) {
      throw new Error('Semua frame GIF harus berukuran sama.')
    }
  }

  const delayCentis = Math.max(2, Math.round((options.delayMs ?? 120) / 10))
  const loop = Math.max(0, Math.min(65535, Math.round(options.loop ?? 0)))

  const out: number[] = []
  const put16 = (value: number): void => {
    out.push(value & 0xff, (value >> 8) & 0xff)
  }
  const putString = (text: string): void => {
    for (let i = 0; i < text.length; i += 1) out.push(text.charCodeAt(i) & 0xff)
  }

  putString('GIF89a')
  put16(width)
  put16(height)
  out.push(0xf7) // global color table 256 warna, 8 bit resolusi
  out.push(0) // background color index
  out.push(0) // pixel aspect ratio
  for (let i = 0; i < PALETTE.length; i += 1) out.push(PALETTE[i] ?? 0)

  // NETSCAPE2.0 looping extension
  out.push(0x21, 0xff, 0x0b)
  putString('NETSCAPE2.0')
  out.push(0x03, 0x01)
  put16(loop)
  out.push(0x00)

  for (const frame of frames) {
    const indexed = quantizeRgbaToPalette(frame.data, width, height)

    // Graphic Control Extension
    out.push(0x21, 0xf9, 0x04)
    out.push(0x04) // disposal = do not dispose, tanpa transparansi
    put16(delayCentis)
    out.push(0x00) // transparent color index
    out.push(0x00)

    // Image Descriptor
    out.push(0x2c)
    put16(0)
    put16(0)
    put16(width)
    put16(height)
    out.push(0x00) // tanpa local color table, tidak interlaced

    out.push(8) // LZW minimum code size
    const compressed = lzwEncode(indexed, 8)
    writeSubBlocks(out, compressed)
  }

  out.push(0x3b)
  return Uint8Array.from(out)
}
