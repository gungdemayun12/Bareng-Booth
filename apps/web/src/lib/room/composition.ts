import type { CompositionMode } from '@barengbooth/shared'

export const COMPOSITION_META: Record<
  CompositionMode,
  { label: string; hint: string; short: string }
> = {
  split: {
    label: 'Satu frame bersama',
    hint: 'Semua peserta masuk ke satu strip dan tampil berdampingan di tiap jepretan.',
    short: 'Semua peserta tampil berdampingan di tiap jepretan.',
  },
  individual: {
    label: 'Strip masing-masing',
    hint: 'Tiap orang dapat strip sendiri. Hasil tetap bisa digabung jadi satu frame setelah foto.',
    short: 'Tiap peserta punya strip sendiri.',
  },
}
