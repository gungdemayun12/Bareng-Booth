/** Kartu pose/challenge deterministik per jepretan agar semua peserta mendapat arahan sama. */

export interface PoseCard {
  emoji: string
  title: string
  hint: string
}

export const POSE_CARDS: PoseCard[] = [
  { emoji: '😄', title: 'Senyum paling lebar', hint: 'Tunjukkan gigi terbaikmu!' },
  { emoji: '✌️', title: 'Dua jari peace', hint: 'Angkat peace sign di dekat wajah.' },
  { emoji: '🫶', title: 'Bentuk hati', hint: 'Satukan tangan membentuk hati di depan dada.' },
  { emoji: '😎', title: 'Gaya keren', hint: 'Lihat ke kamera dengan ekspresi santai.' },
  { emoji: '😘', title: 'Lempar ciuman', hint: 'Tunjuk ke kamera seolah memberi ciuman.' },
  { emoji: '🤪', title: 'Muka lucu', hint: 'Bebaskan ekspresi paling konyolmu.' },
  { emoji: '🙌', title: 'Tangan ke atas', hint: 'Angkat kedua tangan seperti merayakan.' },
  { emoji: '😮', title: 'Ekspresi kaget', hint: 'Buka mulut dan mata lebar-lebar.' },
  { emoji: '🫡', title: 'Salam hormat', hint: 'Tangan ke pelipis dengan gaya gagah.' },
  { emoji: '🤗', title: 'Pelukan virtual', hint: 'Rentangkan tangan seolah memeluk kamera.' },
  { emoji: '😴', title: 'Gaya ngantuk', hint: 'Sandarkan kepala ke tangan dengan mata terpejam.' },
  { emoji: '🤩', title: 'Mata berbinar', hint: 'Lihat kamera dengan senyum antusias.' },
  { emoji: '🕺', title: 'Pose dansa', hint: 'Condongkan badan dan angkat satu tangan.' },
  { emoji: '🐱', title: 'Pose kucing', hint: 'Tangkupkan tangan seperti cakar kucing.' },
  { emoji: '💪', title: 'Tunjukkan otot', hint: 'Tekuk lengan dengan gaya percaya diri.' },
  { emoji: '🫣', title: 'Intip dari balik tangan', hint: 'Tutup sebagian wajah dengan kedua tangan.' },
]

function hashSeed(value: string): number {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

/** Pilih kartu pose yang sama untuk seed + indeks jepretan di semua perangkat. */
export function poseForShot(seed: string | null | undefined, shotIndex: number): PoseCard {
  const index = hashSeed(`${seed ?? 'barengbooth'}:${shotIndex}`) % POSE_CARDS.length
  return POSE_CARDS[index] ?? POSE_CARDS[0]!
}
