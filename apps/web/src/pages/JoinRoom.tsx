import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, DoorOpen, Loader2 } from 'lucide-react'
import { DisplayNameSchema, LIMITS, type RoomPreviewResponse } from '@barengbooth/shared'
import { Button, buttonStyles } from '@/components/Button'
import { Field } from '@/components/Field'
import { Card, PageHeader } from '@/components/Section'
import { ApiClientError, joinRoom, previewRoom } from '@/lib/api'
import { isValidRoomCode, normalizeRoomCodeInput } from '@/lib/roomCode'
import { usePageTitle } from '@/lib/usePageTitle'
import { useRoomSession, useRoomSessions } from '@/stores/roomSessions'

export function JoinRoom() {
  const { code: codeParam } = useParams<{ code: string }>()
  const navigate = useNavigate()
  const saveSession = useRoomSessions((state) => state.save)

  const [code, setCode] = useState(() => normalizeRoomCodeInput(codeParam ?? ''))
  const [displayName, setDisplayName] = useState('')
  const [preview, setPreview] = useState<RoomPreviewResponse | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const existingSession = useRoomSession(code.length === LIMITS.ROOM_CODE_LENGTH ? code : undefined)

  usePageTitle('Gabung room')

  useEffect(() => {
    if (code.length !== LIMITS.ROOM_CODE_LENGTH) {
      setPreview(null)
      setPreviewError(null)
      return
    }
    if (!isValidRoomCode(code)) {
      setPreview(null)
      setPreviewError('Kode ini memakai karakter yang tidak dipakai sistem. Cek lagi, ya.')
      return
    }

    let cancelled = false
    const timer = window.setTimeout(() => {
      setChecking(true)
      previewRoom(code)
        .then((data) => {
          if (cancelled) return
          setPreview(data)
          setPreviewError(null)
        })
        .catch((caught: unknown) => {
          if (cancelled) return
          setPreview(null)
          setPreviewError(
            caught instanceof ApiClientError ? caught.message : 'Gagal memeriksa kode room.',
          )
        })
        .finally(() => {
          if (!cancelled) setChecking(false)
        })
    }, 350)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [code])

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!isValidRoomCode(code)) {
      setFieldError('Kode room harus 6 karakter huruf/angka.')
      return
    }
    const nameResult = DisplayNameSchema.safeParse(displayName)
    if (!nameResult.success) {
      setFieldError(nameResult.error.issues[0]?.message ?? 'Nama tidak valid.')
      return
    }
    setFieldError(null)
    setBusy(true)
    setError(null)
    try {
      const session = await joinRoom(code, { displayName: nameResult.data })
      saveSession(session)
      navigate(`/ruang/${session.room.code}`, { replace: true })
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : 'Gagal gabung room. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Punya kode?"
        title="Masuk ke bilik fotonya."
        description="Kode room terdiri dari 6 karakter. Huruf besar dan kecil sama saja, spasi otomatis dibuang."
      />

      <div className="container-page grid gap-8 py-10 sm:py-14 lg:grid-cols-[0.95fr_1.05fr] lg:gap-12">
        <Card className="h-fit">
          <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
            <Field
              label="Kode room"
              placeholder="K7M2QP"
              inputMode="text"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={LIMITS.ROOM_CODE_LENGTH}
              value={code}
              onChange={(event) => {
                setCode(normalizeRoomCodeInput(event.target.value))
                setFieldError(null)
              }}
              error={fieldError ?? undefined}
              className="font-display text-[22px] tracking-[0.32em] uppercase"
              hint={`${LIMITS.ROOM_CODE_LENGTH} karakter, tanpa huruf O, I, dan L.`}
              required
            />

            <Field
              label="Nama panggilan"
              placeholder="Misalnya: Dimas"
              autoComplete="nickname"
              maxLength={LIMITS.DISPLAY_NAME_MAX}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              hint="Nama ini yang dilihat host di daftar peserta."
              required
            />

            {error ? (
              <p
                role="alert"
                className="rounded-sm border border-coral/30 bg-coral-soft/40 px-3 py-2.5 text-[13px] font-medium text-coral-deep"
              >
                {error}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
              <Button
                type="submit"
                size="lg"
                disabled={busy || code.length !== LIMITS.ROOM_CODE_LENGTH}
              >
                {busy ? 'Masuk…' : 'Gabung room'}
                {busy ? null : <DoorOpen className="h-4 w-4" aria-hidden="true" />}
              </Button>
              <Link to="/ruang/baru" className={buttonStyles('ghost', 'lg')}>
                Buat room sendiri
              </Link>
            </div>
          </form>
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg tracking-tight">Pratinjau room</h2>
              {checking ? (
                <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-soft">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  memeriksa
                </span>
              ) : null}
            </div>

            {code.length !== LIMITS.ROOM_CODE_LENGTH ? (
              <p className="mt-3 text-[14px] leading-relaxed text-ink-soft">
                Masukkan 6 karakter untuk melihat nama room dan sisa kursi sebelum bergabung.
              </p>
            ) : previewError ? (
              <p className="mt-3 rounded-sm border border-coral/25 bg-coral-soft/30 px-3 py-2.5 text-[13px] font-medium text-coral-deep">
                {previewError}
              </p>
            ) : preview ? (
              <div className="mt-3 flex flex-col gap-4">
                <div className="flex items-start justify-between gap-4 rounded-md border border-dashed border-line bg-paper-deep/40 p-4">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-soft">
                      Nama room
                    </p>
                    <p className="mt-1 truncate font-display text-2xl tracking-tight">
                      {preview.name ?? 'Room tanpa nama'}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-sm border border-ink/15 bg-surface px-3 py-2 font-display text-lg tracking-[0.18em] text-ink">
                    {preview.code}
                  </span>
                </div>
                <dl className="grid grid-cols-2 gap-3 text-[13px]">
                  <div className="rounded-md border border-line bg-surface p-3">
                    <dt className="text-[11px] uppercase tracking-[0.14em] text-ink-soft">
                      Status
                    </dt>
                    <dd className="mt-1 font-semibold capitalize">{preview.status}</dd>
                  </div>
                  <div className="rounded-md border border-line bg-surface p-3">
                    <dt className="text-[11px] uppercase tracking-[0.14em] text-ink-soft">Kursi</dt>
                    <dd className="mt-1 font-semibold">
                      {preview.joinedCount} dari {preview.maxParticipants} terisi
                    </dd>
                  </div>
                </dl>
                {preview.seatsLeft === 0 ? (
                  <p className="rounded-sm border border-coral/25 bg-coral-soft/30 px-3 py-2.5 text-[13px] font-medium text-coral-deep">
                    Room ini sudah penuh. Minta host membuat room baru.
                  </p>
                ) : (
                  <p className="text-[13px] text-ink-soft">
                    Tersisa {preview.seatsLeft} kursi. Isi nama panggilan lalu tekan Gabung room.
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-3 text-[14px] text-ink-soft">Menyiapkan pratinjau…</p>
            )}
          </Card>

          {existingSession ? (
            <div className="rounded-lg border border-mint/30 bg-mint-soft/40 p-5">
              <p className="text-[14px] font-semibold text-mint-deep">Kamu sudah di room ini</p>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                Sebagai {existingSession.self.displayName} ({existingSession.self.role}).
              </p>
              <Link
                to={`/ruang/${existingSession.room.code}`}
                className={buttonStyles('secondary', 'sm', 'mt-3')}
              >
                Lanjut ke room
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          ) : null}

          <div className="rounded-lg border border-dashed border-line bg-paper-deep/40 p-5 text-[13px] leading-relaxed text-ink-soft">
            <p className="font-semibold text-ink">Kode tidak berfungsi?</p>
            <p className="mt-1.5">
              Room bisa kedaluwarsa setelah 30 menit tanpa aktivitas, atau host sudah menutupnya.
              Minta kode baru ke host, ya.
            </p>
          </div>
        </div>
      </div>
    </>
  )
}
