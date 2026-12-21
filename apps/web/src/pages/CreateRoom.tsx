import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Clock, Copy, Users } from 'lucide-react'
import {
  CreateRoomInputSchema,
  DisplayNameSchema,
  LIMITS,
  RoomNameSchema,
  type CreateRoomInput,
} from '@barengbooth/shared'
import { Button, buttonStyles } from '@/components/Button'
import { Field } from '@/components/Field'
import { Card, PageHeader } from '@/components/Section'
import { ApiClientError, createRoom } from '@/lib/api'
import { usePageTitle } from '@/lib/usePageTitle'
import { useRoomSessions } from '@/stores/roomSessions'

interface FieldErrors {
  displayName?: string
  roomName?: string
}

export function CreateRoom() {
  usePageTitle('Buat room')
  const navigate = useNavigate()
  const saveSession = useRoomSessions((state) => state.save)

  const [displayName, setDisplayName] = useState('')
  const [roomName, setRoomName] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nameResult = DisplayNameSchema.safeParse(displayName)
    const roomNameResult = roomName.trim().length > 0 ? RoomNameSchema.safeParse(roomName) : null

    const nextErrors: FieldErrors = {}
    if (!nameResult.success) {
      nextErrors.displayName = nameResult.error.issues[0]?.message ?? 'Nama tidak valid.'
    }
    if (roomNameResult && !roomNameResult.success) {
      nextErrors.roomName = roomNameResult.error.issues[0]?.message ?? 'Nama room tidak valid.'
    }
    setFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0 || !nameResult.success) return

    const input: CreateRoomInput = { displayName: nameResult.data }
    if (roomNameResult?.success) input.roomName = roomNameResult.data

    const parsed = CreateRoomInputSchema.safeParse(input)
    if (!parsed.success) {
      setError('Data room belum lengkap. Periksa lagi, ya.')
      return
    }

    setBusy(true)
    setError(null)
    try {
      const session = await createRoom(parsed.data)
      saveSession(session)
      navigate(`/ruang/${session.room.code}`, { replace: true })
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : 'Gagal membuat room. Coba lagi sebentar lagi.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Langkah pertama"
        title="Buka bilik foto baru."
        description="Cukup nama panggilan. Setelah room dibuat, kamu dapat kode 6 huruf untuk dibagikan ke satu orang."
      />

      <div className="container-page grid gap-8 py-10 sm:py-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
        <Card className="h-fit">
          <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
            <Field
              label="Nama panggilan"
              placeholder="Misalnya: Kirana"
              autoComplete="nickname"
              maxLength={LIMITS.DISPLAY_NAME_MAX}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              error={fieldErrors.displayName}
              hint={`Maksimal ${LIMITS.DISPLAY_NAME_MAX} karakter. Muncul di layar pasanganmu.`}
              required
            />
            <Field
              label="Nama room (opsional)"
              placeholder="Misalnya: Jumat malam"
              maxLength={LIMITS.ROOM_NAME_MAX}
              value={roomName}
              onChange={(event) => setRoomName(event.target.value)}
              error={fieldErrors.roomName}
              hint="Bantu kamu mengenali room kalau nanti punya lebih dari satu."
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
              <Button type="submit" size="lg" disabled={busy}>
                {busy ? 'Membuka room…' : 'Buat room sekarang'}
                {busy ? null : <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </Button>
              <Link to="/ruang/gabung" className={buttonStyles('ghost', 'lg')}>
                Sudah punya kode?
              </Link>
            </div>
          </form>
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <h2 className="text-lg tracking-tight">Setelah room dibuat</h2>
            <ul className="mt-4 flex flex-col gap-4 text-[14px] leading-relaxed text-ink-soft">
              <li className="flex gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-coral-soft text-coral-deep">
                  <Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span>
                  Kamu mendapat kode 6 huruf dan tautan siap kirim. Kode memakai alfabet tanpa huruf
                  ambigu, jadi aman dibacakan lewat telepon.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-coral-soft text-coral-deep">
                  <Users className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span>
                  Room menampung {LIMITS.ROOM_MAX_PARTICIPANTS} orang: kamu sebagai host dan satu
                  tamu. Kalau tamu keluar, host bisa mengundang orang lain.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-coral-soft text-coral-deep">
                  <Clock className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span>
                  Room berlaku 24 jam, tetapi otomatis kedaluwarsa setelah 30 menit tanpa aktivitas
                  supaya tidak menumpuk.
                </span>
              </li>
            </ul>
          </Card>

          <div className="rounded-lg border border-dashed border-line bg-paper-deep/40 p-5 text-[13px] leading-relaxed text-ink-soft">
            <p className="font-semibold text-ink">Tanpa akun pun jalan</p>
            <p className="mt-1.5">
              Sesi tamu disimpan di tab browser ini. Menutup tab berarti keluar dari room, jadi
              jangan tutup tab sebelum fotonya diunduh.
            </p>
          </div>
        </div>
      </div>
    </>
  )
}
