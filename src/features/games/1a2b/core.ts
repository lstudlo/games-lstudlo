import type { DigitLength, GuessScore } from './domain/types'

export const DIGIT_LENGTH_OPTIONS = [3, 4, 5] as const satisfies readonly DigitLength[]

export function randomRoomId() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let value = ''
  for (let index = 0; index < 8; index += 1) {
    value += alphabet[Math.floor(Math.random() * alphabet.length)]
  }
  return value
}

export function validateDigits(value: string, digitLength: DigitLength) {
  const trimmed = value.trim()

  if (!/^\d+$/.test(trimmed)) {
    return { ok: false as const, message: 'Use digits only.' }
  }

  if (trimmed.length !== digitLength) {
    return { ok: false as const, message: `Enter exactly ${digitLength} digits.` }
  }

  const unique = new Set(trimmed.split(''))
  if (unique.size !== trimmed.length) {
    return { ok: false as const, message: 'Digits must be unique.' }
  }

  return { ok: true as const }
}

export function scoreGuess(secret: string, guess: string): GuessScore {
  let bulls = 0
  let cows = 0

  for (let index = 0; index < guess.length; index += 1) {
    if (guess[index] === secret[index]) {
      bulls += 1
      continue
    }

    if (secret.includes(guess[index])) {
      cows += 1
    }
  }

  return { bulls, cows }
}

export function generateSecret(length: DigitLength) {
  const digits = Array.from({ length: 10 }, (_, i) => String(i))

  for (let i = digits.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[digits[i], digits[j]] = [digits[j], digits[i]]
  }

  return digits.slice(0, length).join('')
}

export function formatScore(score: GuessScore) {
  return `${score.bulls}A${score.cows}B`
}

export async function sha256Hex(input: string) {
  const bytes = new TextEncoder().encode(input)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')
}

export function createSalt() {
  const bytes = new Uint8Array(12)
  crypto.getRandomValues(bytes)
  return Array.from(bytes)
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')
}

export function nowMs() {
  return Date.now()
}

export function elapsedSeconds(startedAt: number, finishedAt: number | null) {
  const end = finishedAt ?? nowMs()
  return Math.max(0, Math.floor((end - startedAt) / 1000))
}

export function formatElapsed(seconds: number) {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function parseRoomInput(raw: string) {
  const trimmed = raw.trim()
  if (!trimmed) return null

  try {
    const asUrl = new URL(trimmed)
    const match = asUrl.pathname.match(/\/games\/1a2b\/room\/([^/]+)/)
    return match?.[1] ?? null
  } catch {
    return trimmed.replace(/[^A-Za-z0-9_-]/g, '') || null
  }
}
