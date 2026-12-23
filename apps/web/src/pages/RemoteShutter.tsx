import { useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Camera, Check, Smartphone, TriangleAlert } from 'lucide-react'
import { ApiClientError, triggerRemoteShutter } from '@/lib/api'
import { Button } from '@/components/Button'
import { Card, PageHeader } from '@/components/Section'
import { usePageTitle } from '@/lib/usePageTitle'

export function RemoteShutter() {
  const { code = '' } = useParams<{ code: string }>()
  const [params] = useSearchParams()
  const token = params.get('t')?.trim() ?? ''
  const [busy, setBusy] = useState(false)
  const [count, setCount] = useState(0)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  usePageTitle(`Remote shutter ${code}`)

  const fire = async () => {
    if (!token) {
      setError('Tautan remote tidak lengkap. Scan ulang QR dari layar host.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await triggerRemoteShutter(code, token)
      setCount((value) => value + 1)
      setStatus('Rana dipicu. Lihat layar kamera utama untuk jepretan berikutnya.')
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(60)
      }
    } catch (caught) {
      if (caught instanceof ApiClientError) {
        setError(caught.message)
      } else {
        setError('Tidak bisa terhubung ke room. Coba lagi sebentar.')
      }
      setStatus(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="container-page mx-auto max-w-xl pt-6 pb-14 sm:pt-10">
      <PageHeader
        eyebrow={`Room ${code} · Remote shutter`}
        title="Jepret dari HP"
        description="Halaman ini terhubung ke room sebagai host. Tekan tombol besar untuk mengambil jepretan berikutnya di semua kamera."
      />

      {!token ? (
        <p
          role="alert"
          className="mt-6 flex items-start gap-2 rounded-sm border border-coral/50 bg-coral-soft/50 px-4 py-3 text-[13px] text-coral-deep"
        >
          <TriangleAlert size={17} strokeWidth={1.5} aria-hidden="true" className="mt-0.5 shrink-0" />
          Tautan ini tidak memuat token host. Scan ulang QR remote shutter dari layar host.
        </p>
      ) : null}

      <Card className="mt-6">
        <div className="flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-coral-soft text-coral-deep">
            <Smartphone size={26} strokeWidth={1.5} aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-xl font-semibold tracking-tight text-ink">Rana jarak jauh</h2>
          <p className="mt-1 max-w-[34ch] text-[13px] leading-relaxed text-ink-soft">
            Setiap tekanan mengambil satu jepretan yang masih tersisa. Jangan tutup halaman ini
            selama sesi berlangsung.
          </p>
          <Button
            size="lg"
            className="mt-6 h-24 w-full max-w-sm flex-col gap-1 text-base"
            onClick={() => void fire()}
            disabled={busy || !token}
          >
            <Camera size={26} strokeWidth={1.5} aria-hidden="true" />
            {busy ? 'Mengirim...' : 'Ambil jepretan'}
          </Button>

          {status ? (
            <p
              role="status"
              aria-live="polite"
              className="mt-5 flex items-start gap-2 rounded-sm border border-mint/50 bg-mint-soft/60 px-3.5 py-2.5 text-left text-[13px] font-medium text-mint-deep"
            >
              <Check size={16} strokeWidth={1.5} aria-hidden="true" className="mt-0.5 shrink-0" />
              <span>
                {status}
                {count > 0 ? ` Total pemicuan: ${count}.` : ''}
              </span>
            </p>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="mt-5 flex items-start gap-2 rounded-sm border border-coral/50 bg-coral-soft/50 px-3.5 py-2.5 text-left text-[13px] font-medium text-coral-deep"
            >
              <TriangleAlert size={16} strokeWidth={1.5} aria-hidden="true" className="mt-0.5 shrink-0" />
              {error}
            </p>
          ) : null}
        </div>
      </Card>

      <p className="mt-5 text-center text-[12px] leading-relaxed text-ink-soft">
        Remote shutter hanya berlaku saat sesi foto sedang berjalan dan token host masih aktif.
      </p>
    </div>
  )
}
