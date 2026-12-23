import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

interface QrCodeProps {
  value: string
  size?: number
  label?: string
  caption?: string
}

export function QrCode({
  value,
  size = 128,
  label = 'QR Code untuk gabung room',
  caption = 'Scan untuk gabung',
}: QrCodeProps) {
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      color: { dark: '#1a1625', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setSrc(url)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [value, size])

  if (!src) return null

  return (
    <div className="inline-flex flex-col items-center gap-1 rounded-md border border-ink/15 bg-white p-2">
      <img src={src} alt={label} width={size} height={size} className="block rounded-sm" />
      <span className="text-[10px] font-medium text-[#5c556a]">{caption}</span>
    </div>
  )
}
