let audioContext: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  try {
    if (!audioContext) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return null
      audioContext = new Ctor()
    }
    if (audioContext.state === 'suspended') void audioContext.resume()
    return audioContext
  } catch {
    return null
  }
}

function tone(
  ctx: AudioContext,
  start: number,
  frequency: number,
  endFrequency: number,
  duration: number,
  volume: number,
  type: OscillatorType = 'sine',
): void {
  const oscillator = ctx.createOscillator()
  const gain = ctx.createGain()
  oscillator.type = type
  oscillator.frequency.setValueAtTime(frequency, start)
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(40, endFrequency), start + duration)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  oscillator.connect(gain)
  gain.connect(ctx.destination)
  oscillator.start(start)
  oscillator.stop(start + duration + 0.03)
}

export function playTick(enabled: boolean): void {
  if (!enabled) return
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    tone(ctx, now, 820, 760, 0.09, 0.1, 'sine')
  } catch {
    // Audio opsional; abaikan bila diblokir browser.
  }
}

export function playShutter(enabled: boolean): void {
  if (!enabled) return
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    tone(ctx, now, 1700, 500, 0.05, 0.2, 'triangle')
    tone(ctx, now + 0.075, 980, 320, 0.08, 0.16, 'triangle')
  } catch {
    // abaikan
  }
}

export function playChime(enabled: boolean): void {
  if (!enabled) return
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    tone(ctx, now, 660, 660, 0.16, 0.11, 'sine')
    tone(ctx, now + 0.14, 880, 880, 0.22, 0.11, 'sine')
  } catch {
    // abaikan
  }
}

/** Ucapkan teks hitung mundur dengan suara browser (Bahasa Indonesia bila tersedia). */
export function speakText(enabled: boolean, text: string): void {
  if (!enabled) return
  if (typeof window === 'undefined' || typeof window.speechSynthesis === 'undefined') return
  try {
    const synth = window.speechSynthesis
    if (typeof SpeechSynthesisUtterance === 'undefined') return
    synth.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'id-ID'
    utterance.rate = 1.12
    utterance.pitch = 1.08
    utterance.volume = 1
    const voices = synth.getVoices()
    const indonesian =
      voices.find((voice) => voice.lang.toLowerCase().startsWith('id')) ??
      voices.find((voice) => voice.lang.toLowerCase().startsWith('ms'))
    if (indonesian) utterance.voice = indonesian
    synth.speak(utterance)
  } catch {
    // Suara opsional; abaikan bila diblokir browser.
  }
}

export function speakCountdownNumber(enabled: boolean, value: number): void {
  speakText(enabled, String(value))
}

export function speakSenyum(enabled: boolean): void {
  speakText(enabled, 'Senyum!')
}

export function stopSpeech(): void {
  if (typeof window === 'undefined' || typeof window.speechSynthesis === 'undefined') return
  try {
    window.speechSynthesis.cancel()
  } catch {
    // abaikan
  }
}
