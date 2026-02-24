import type { DigitLength } from './domain/types'

const PREFS_KEY = 'games-lstudlo:1a2b:prefs'
const ROOM_DRAFT_KEY = 'games-lstudlo:1a2b:room-draft'

export interface OneA2BPrefs {
  playerName: string
  digitLength: DigitLength
}

export interface RoomDraft {
  roomId: string
  hostName: string
  digitLength: DigitLength
}

const DEFAULT_PREFS: OneA2BPrefs = {
  playerName: '',
  digitLength: 4,
}

function canUseStorage() {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
}

export function readPrefs(): OneA2BPrefs {
  if (!canUseStorage()) return DEFAULT_PREFS

  try {
    const raw = window.localStorage.getItem(PREFS_KEY)
    if (!raw) return DEFAULT_PREFS
    const parsed = JSON.parse(raw) as Partial<OneA2BPrefs>
    const digitLength = parsed.digitLength === 3 || parsed.digitLength === 4 || parsed.digitLength === 5 ? parsed.digitLength : 4

    return {
      playerName: typeof parsed.playerName === 'string' ? parsed.playerName : '',
      digitLength,
    }
  } catch {
    return DEFAULT_PREFS
  }
}

export function writePrefs(prefs: OneA2BPrefs) {
  if (!canUseStorage()) return
  window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
}

export function writeRoomDraft(draft: RoomDraft) {
  if (!canUseStorage()) return
  window.localStorage.setItem(ROOM_DRAFT_KEY, JSON.stringify(draft))
}

export function readRoomDraft(roomId: string): RoomDraft | null {
  if (!canUseStorage()) return null
  try {
    const raw = window.localStorage.getItem(ROOM_DRAFT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<RoomDraft>
    if (parsed.roomId !== roomId) return null
    if (parsed.digitLength !== 3 && parsed.digitLength !== 4 && parsed.digitLength !== 5) return null
    return {
      roomId,
      hostName: typeof parsed.hostName === 'string' ? parsed.hostName : '',
      digitLength: parsed.digitLength,
    }
  } catch {
    return null
  }
}
