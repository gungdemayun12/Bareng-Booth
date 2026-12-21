import { memo, useEffect, useRef } from 'react'
import type { LayoutId } from '@barengbooth/shared'
import { createInitialDoc } from '@/lib/editor/defaults'
import { getTemplate } from '@/lib/editor/catalog'
import { computeGeometry, drawDocument } from '@/lib/editor/render'
import { getPreviewPhotos, preloadPreviewPhotos } from '@/lib/editor/previewPhotos'
import { getSamplePhotos } from '@/lib/editor/samplePhotos'

interface FramePreviewProps {
  templateId: string | null
  layoutId?: LayoutId
  /** Sisi terpanjang bitmap dalam piksel CSS. */
  maxEdge?: number
  className?: string
  ariaLabel?: string
}

/** Pratinjau hasil akhir frame memakai dokumen editor dan foto contoh realistis. */
export const FramePreview = memo(function FramePreview({
  templateId,
  layoutId = 'grid-2x2',
  maxEdge = 420,
  className,
  ariaLabel,
}: FramePreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    let alive = true
    const draw = (): void => {
      if (!alive) return
      const canvas = canvasRef.current
      if (!canvas) return
      const template = getTemplate(templateId)
      const doc = createInitialDoc({
        layoutId,
        backgroundId: 'original',
        templateId: template?.id ?? null,
        dynamic: { names: 'Kamu & Aku', title: 'foto kita', room: '' },
      })
      const geometry = computeGeometry(doc)
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const scale = (maxEdge / Math.max(geometry.width, geometry.height)) * dpr
      const width = Math.max(1, Math.round(geometry.width * scale))
      const height = Math.max(1, Math.round(geometry.height * scale))
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, width, height)
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      const photos =
        getPreviewPhotos(template?.id ?? null, geometry.cells.length) ??
        getSamplePhotos(geometry.cells.length)
      drawDocument(ctx, doc, { images: photos })
    }
    draw()
    preloadPreviewPhotos(templateId)
      .then(() => {
        if (alive) draw()
      })
      .catch(() => undefined)
    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(draw).catch(() => undefined)
    }
    return () => {
      alive = false
    }
  }, [templateId, layoutId, maxEdge])

  return (
    <canvas
      ref={canvasRef}
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
      className={className}
      style={{
        display: 'block',
        width: 'auto',
        height: 'auto',
        maxWidth: '100%',
        maxHeight: '100%',
      }}
    />
  )
})
