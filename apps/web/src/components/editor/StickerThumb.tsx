import { useEffect, useRef } from 'react'
import { getSticker } from '../../lib/editor/catalog'

interface StickerThumbProps {
  stickerId: string
  size?: number
  className?: string
}

/** Menggambar stiker prosedural ke canvas kecil, dipakai di panel dan daftar. */
export function StickerThumb({ stickerId, size = 44, className }: StickerThumbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const def = getSticker(stickerId)
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const pixels = Math.round(size * dpr)
    canvas.width = pixels
    canvas.height = pixels
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, pixels, pixels)
    if (!def) return
    ctx.scale(pixels / 100, pixels / 100)
    def.draw(ctx)
  }, [stickerId, size])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className}
      style={{ width: size, height: size }}
    />
  )
}
