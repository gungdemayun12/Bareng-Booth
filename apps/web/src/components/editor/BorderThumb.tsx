import { memo, useEffect, useRef } from 'react'
import { drawBorder } from '@/lib/editor/render'

interface BorderThumbProps {
  borderId: string | null
  accent?: string
}

/** Menggambar pratinjau bingkai langsung lewat Canvas2D agar identik dengan hasil ekspor. */
export const BorderThumb = memo(function BorderThumb({
  borderId,
  accent = '#ff6b5e',
}: BorderThumbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const width = 160
    const height = 112
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const isDark = borderId === 'film' || borderId === 'lights' || borderId === 'ornaments' || borderId === 'fireworks'
    ctx.fillStyle = isDark ? '#1c1829' : '#fff8f0'
    ctx.fillRect(0, 0, width, height)

    // Gambar dua slot foto contoh di tengah agar bingkai terlihat konteksnya.
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.12)' : '#f0e4d3'
    ctx.beginPath()
    ctx.roundRect(18, 16, 58, 80, 6)
    ctx.roundRect(84, 16, 58, 80, 6)
    ctx.fill()

    if (borderId) {
      drawBorder(ctx, borderId, { width, height, minDim: Math.min(width, height) }, accent)
    }
  }, [borderId, accent])

  if (!borderId) {
    return (
      <div className="flex h-14 w-full items-center justify-center rounded-sm border border-dashed border-ed-line-strong bg-ed-fill text-[11px] font-medium text-ed-muted">
        Polos
      </div>
    )
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="block h-14 w-full rounded-sm border border-ed-line object-cover"
    />
  )
})
