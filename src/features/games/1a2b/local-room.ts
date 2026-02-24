import { useEffect, useMemo, useState } from 'react'
import type { DigitLength, IntegrityCheckResult, MoveRecord, PlayerSeat, RoomState } from './domain/types'
import { DEFAULT_1A2B_SETTINGS } from './domain/types'
import { createSalt, nowMs, scoreGuess, sha256Hex, validateDigits } from './core'
import { readRoomDraft } from './local-prefs'

type DemoMove = MoveRecord & { id: string }

interface DemoPlayer {
  uid: string
  displayName: string
  provider: 'anonymous' | 'google'
  photoURL?: string | null
  joinedAt: number
  isConnected: boolean
  lastSeenAt: number
  isReadyInLobby: boolean
  secretCommittedAt?: number
  secretRevealedAt?: number
}

interface DemoSecret {
  commitHash: string
  revealedSecret?: string
  salt?: string
  revealedAt?: number
}

interface DemoRoomDoc {
  gameKey: '1a2b'
  status: 'lobby' | 'active' | 'finished' | 'abandoned'
  createdAt: number
  updatedAt: number
  createdByUid: string
  hostSeat: PlayerSeat
  settings: {
    digitLength: DigitLength
    uniqueDigits: true
    allowLeadingZero: true
  }
  currentTurnSeat: PlayerSeat | null
  winnerSeat: PlayerSeat | null
  integrityStatus: 'pending' | 'verified' | 'failed' | null
  rematchVersion: number
  lastActivityAt: number
}

interface DemoRoomPersisted {
  room: DemoRoomDoc
  players: Partial<Record<PlayerSeat, DemoPlayer>>
  secrets: Partial<Record<PlayerSeat, DemoSecret>>
  moves: DemoMove[]
}

export interface UseMockRoomResult {
  loading: boolean
  viewerSeat: PlayerSeat
  setViewerSeat: (seat: PlayerSeat) => void
  state: RoomState
  pendingMove: DemoMove | null
  integrityCheck: IntegrityCheckResult
  setPlayerName: (seat: PlayerSeat, name: string) => void
  setConnectionState: (seat: PlayerSeat, connected: boolean) => void
  setDigitLength: (digitLength: DigitLength) => void
  commitSecret: (seat: PlayerSeat, secret: string) => Promise<{ ok: true } | { ok: false; message: string }>
  startGame: () => { ok: true } | { ok: false; message: string }
  submitGuess: (seat: PlayerSeat, guess: string) => { ok: true } | { ok: false; message: string }
  resolvePendingMove: (seat: PlayerSeat, bulls: number, cows: number) => { ok: true } | { ok: false; message: string }
  revealSecret: (seat: PlayerSeat, secret: string, salt?: string) => Promise<{ ok: true } | { ok: false; message: string }>
  startAgain: () => void
  resetRoom: () => void
}

const STORAGE_PREFIX = 'games-lstudlo:1a2b:demo-room:'

function storageKey(roomId: string) {
  return `${STORAGE_PREFIX}${roomId}`
}

function makeDefaultRoom(roomId: string): DemoRoomPersisted {
  const draft = readRoomDraft(roomId)
  const createdAt = nowMs()

  const hostName = draft?.hostName?.trim() || 'Host'
  const digitLength = draft?.digitLength ?? DEFAULT_1A2B_SETTINGS.digitLength

  return {
    room: {
      gameKey: '1a2b',
      status: 'lobby',
      createdAt,
      updatedAt: createdAt,
      createdByUid: 'demo-host-A',
      hostSeat: 'A',
      settings: { ...DEFAULT_1A2B_SETTINGS, digitLength },
      currentTurnSeat: null,
      winnerSeat: null,
      integrityStatus: null,
      rematchVersion: 0,
      lastActivityAt: createdAt,
    },
    players: {
      A: {
        uid: 'demo-host-A',
        displayName: hostName,
        provider: 'anonymous',
        joinedAt: createdAt,
        isConnected: true,
        lastSeenAt: createdAt,
        isReadyInLobby: false,
      },
      B: {
        uid: 'demo-guest-B',
        displayName: 'Guest',
        provider: 'anonymous',
        joinedAt: createdAt,
        isConnected: true,
        lastSeenAt: createdAt,
        isReadyInLobby: false,
      },
    },
    secrets: {},
    moves: [],
  }
}

function readPersistedRoom(roomId: string): DemoRoomPersisted {
  if (typeof window === 'undefined') {
    return makeDefaultRoom(roomId)
  }

  try {
    const raw = window.localStorage.getItem(storageKey(roomId))
    if (!raw) return makeDefaultRoom(roomId)
    return JSON.parse(raw) as DemoRoomPersisted
  } catch {
    return makeDefaultRoom(roomId)
  }
}

function writePersistedRoom(roomId: string, room: DemoRoomPersisted) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(storageKey(roomId), JSON.stringify(room))
}

function oppositeSeat(seat: PlayerSeat): PlayerSeat {
  return seat === 'A' ? 'B' : 'A'
}

function toRoomState(roomId: string, value: DemoRoomPersisted): RoomState {
  return {
    roomId,
    room: value.room,
    players: value.players,
    secrets: value.secrets,
    moves: value.moves,
  }
}

function checkIntegrity(value: DemoRoomPersisted): IntegrityCheckResult {
  const violations: string[] = []

  for (const seat of ['A', 'B'] as const) {
    const secret = value.secrets[seat]
    if (!secret?.revealedSecret || !secret.salt) {
      return { status: 'incomplete', violations: [] }
    }
  }

  for (const seat of ['A', 'B'] as const) {
    const secret = value.secrets[seat]
    if (!secret?.revealedSecret) continue

    for (const move of value.moves) {
      if (move.defenderSeat !== seat || move.status !== 'resolved') continue
      if (typeof move.bulls !== 'number' || typeof move.cows !== 'number') continue

      const scored = scoreGuess(secret.revealedSecret, move.guess)
      if (scored.bulls !== move.bulls || scored.cows !== move.cows) {
        violations.push(`Move ${move.turnIndex} is inconsistent with seat ${seat} reveal.`)
      }
    }
  }

  return violations.length > 0
    ? { status: 'failed', violations }
    : { status: 'verified', violations: [] }
}

export function useMockRoom(roomId: string): UseMockRoomResult {
  const [loading, setLoading] = useState(true)
  const [viewerSeat, setViewerSeat] = useState<PlayerSeat>('A')
  const [roomValue, setRoomValue] = useState<DemoRoomPersisted>(() => readPersistedRoom(roomId))

  useEffect(() => {
    setLoading(true)
    const next = readPersistedRoom(roomId)
    setRoomValue(next)
    const timer = window.setTimeout(() => setLoading(false), 450)
    return () => window.clearTimeout(timer)
  }, [roomId])

  useEffect(() => {
    writePersistedRoom(roomId, roomValue)
  }, [roomId, roomValue])

  const pendingMove = useMemo(
    () => [...roomValue.moves].reverse().find((move) => move.status === 'pending_result') ?? null,
    [roomValue.moves],
  )

  const integrityCheck = useMemo(() => checkIntegrity(roomValue), [roomValue])

  const setPlayerName = (seat: PlayerSeat, name: string) => {
    setRoomValue((previous) => {
      const player = previous.players[seat]
      if (!player) return previous
      const updatedAt = nowMs()
      return {
        ...previous,
        room: { ...previous.room, updatedAt, lastActivityAt: updatedAt },
        players: {
          ...previous.players,
          [seat]: { ...player, displayName: name, isReadyInLobby: name.trim().length > 0, lastSeenAt: updatedAt },
        },
      }
    })
  }

  const setConnectionState = (seat: PlayerSeat, connected: boolean) => {
    setRoomValue((previous) => {
      const player = previous.players[seat]
      if (!player) return previous
      const updatedAt = nowMs()
      return {
        ...previous,
        players: {
          ...previous.players,
          [seat]: { ...player, isConnected: connected, lastSeenAt: updatedAt },
        },
        room: { ...previous.room, updatedAt, lastActivityAt: updatedAt },
      }
    })
  }

  const setDigitLength = (digitLength: DigitLength) => {
    setRoomValue((previous) => {
      if (previous.room.status !== 'lobby') return previous
      const updatedAt = nowMs()
      return {
        ...previous,
        room: {
          ...previous.room,
          settings: { ...previous.room.settings, digitLength },
          updatedAt,
          lastActivityAt: updatedAt,
        },
      }
    })
  }

  const commitSecret = async (seat: PlayerSeat, secret: string) => {
    const result = validateDigits(secret, roomValue.room.settings.digitLength)
    if (!result.ok) {
      return { ok: false as const, message: result.message }
    }

    const salt = createSalt()
    const commitHash = await sha256Hex(`${secret}${salt}`)

    setRoomValue((previous) => {
      if (previous.room.status !== 'lobby') return previous
      const updatedAt = nowMs()
      const player = previous.players[seat]
      if (!player) return previous
      return {
        ...previous,
        room: { ...previous.room, updatedAt, lastActivityAt: updatedAt },
        players: {
          ...previous.players,
          [seat]: {
            ...player,
            secretCommittedAt: updatedAt,
            isReadyInLobby: Boolean(player.displayName.trim()),
          },
        },
        secrets: {
          ...previous.secrets,
          [seat]: { commitHash, salt },
        },
      }
    })

    return { ok: true as const }
  }

  const startGame = () => {
    const playersReady = ['A', 'B'].every((seat) => {
      const player = roomValue.players[seat as PlayerSeat]
      return Boolean(player?.displayName.trim()) && Boolean(roomValue.secrets[seat as PlayerSeat]?.commitHash)
    })

    if (!playersReady) {
      return { ok: false as const, message: 'Both players need names and committed secrets.' }
    }

    setRoomValue((previous) => {
      const updatedAt = nowMs()
      return {
        ...previous,
        room: {
          ...previous.room,
          status: 'active',
          currentTurnSeat: previous.room.hostSeat,
          winnerSeat: null,
          integrityStatus: 'pending',
          updatedAt,
          lastActivityAt: updatedAt,
        },
      }
    })

    return { ok: true as const }
  }

  const submitGuess = (seat: PlayerSeat, guess: string) => {
    const validation = validateDigits(guess, roomValue.room.settings.digitLength)
    if (!validation.ok) {
      return { ok: false as const, message: validation.message }
    }

    if (roomValue.room.status !== 'active') {
      return { ok: false as const, message: 'Game is not active.' }
    }
    if (roomValue.room.currentTurnSeat !== seat) {
      return { ok: false as const, message: 'It is not this seat\'s turn.' }
    }
    if (pendingMove) {
      return { ok: false as const, message: 'Resolve the pending guess result first.' }
    }

    setRoomValue((previous) => {
      const updatedAt = nowMs()
      const turnIndex = previous.moves.length + 1
      const move: DemoMove = {
        id: `move-${turnIndex}`,
        rematchVersion: previous.room.rematchVersion,
        turnIndex,
        attackerSeat: seat,
        defenderSeat: oppositeSeat(seat),
        guess,
        status: 'pending_result',
        createdAt: updatedAt,
      }
      return {
        ...previous,
        room: { ...previous.room, updatedAt, lastActivityAt: updatedAt },
        moves: [...previous.moves, move],
      }
    })

    return { ok: true as const }
  }

  const resolvePendingMove = (seat: PlayerSeat, bulls: number, cows: number) => {
    if (!pendingMove) {
      return { ok: false as const, message: 'No pending move to resolve.' }
    }
    if (pendingMove.defenderSeat !== seat) {
      return { ok: false as const, message: 'Only the defending seat can resolve this move.' }
    }
    const digitLength = roomValue.room.settings.digitLength
    if (bulls < 0 || cows < 0 || bulls + cows > digitLength) {
      return { ok: false as const, message: 'Invalid A/B values for current digit length.' }
    }

    setRoomValue((previous) => {
      const updatedAt = nowMs()
      const updatedMoves = previous.moves.map((move) =>
        move.id === pendingMove.id
          ? { ...move, bulls, cows, status: 'resolved' as const, resolvedAt: updatedAt }
          : move,
      )

      const winnerSeat = bulls === digitLength ? pendingMove.attackerSeat : null
      return {
        ...previous,
        moves: updatedMoves,
        room: {
          ...previous.room,
          status: winnerSeat ? 'finished' : previous.room.status,
          winnerSeat,
          currentTurnSeat: winnerSeat ? null : pendingMove.defenderSeat,
          integrityStatus: winnerSeat ? 'pending' : previous.room.integrityStatus,
          updatedAt,
          lastActivityAt: updatedAt,
        },
      }
    })

    return { ok: true as const }
  }

  const revealSecret = async (seat: PlayerSeat, secret: string, saltOverride?: string) => {
    const secretDoc = roomValue.secrets[seat]
    if (!secretDoc?.commitHash) {
      return { ok: false as const, message: 'Secret was not committed for this seat.' }
    }

    const validation = validateDigits(secret, roomValue.room.settings.digitLength)
    if (!validation.ok) {
      return { ok: false as const, message: validation.message }
    }

    const salt = (saltOverride ?? secretDoc.salt ?? '').trim()
    if (!salt) {
      return { ok: false as const, message: 'Salt is required for reveal verification.' }
    }

    const computed = await sha256Hex(`${secret}${salt}`)
    if (computed !== secretDoc.commitHash) {
      return { ok: false as const, message: 'Reveal does not match the original commit hash.' }
    }

    setRoomValue((previous) => {
      const updatedAt = nowMs()
      const next: DemoRoomPersisted = {
        ...previous,
        room: { ...previous.room, updatedAt, lastActivityAt: updatedAt },
        secrets: {
          ...previous.secrets,
          [seat]: { ...previous.secrets[seat]!, revealedSecret: secret, salt, revealedAt: updatedAt },
        },
        players: {
          ...previous.players,
          [seat]: previous.players[seat]
            ? { ...previous.players[seat]!, secretRevealedAt: updatedAt }
            : previous.players[seat],
        },
      }

      const integrity = checkIntegrity(next)
      if (integrity.status !== 'incomplete') {
        next.room = {
          ...next.room,
          integrityStatus: integrity.status,
        }
      }
      return next
    })

    return { ok: true as const }
  }

  const startAgain = () => {
    setRoomValue((previous) => {
      const updatedAt = nowMs()
      return {
        room: {
          ...previous.room,
          status: 'lobby',
          currentTurnSeat: null,
          winnerSeat: null,
          integrityStatus: null,
          rematchVersion: previous.room.rematchVersion + 1,
          updatedAt,
          lastActivityAt: updatedAt,
        },
        players: {
          A: previous.players.A
            ? { ...previous.players.A, secretCommittedAt: undefined, secretRevealedAt: undefined }
            : undefined,
          B: previous.players.B
            ? { ...previous.players.B, secretCommittedAt: undefined, secretRevealedAt: undefined }
            : undefined,
        },
        secrets: {},
        moves: [],
      }
    })
  }

  const resetRoom = () => {
    setRoomValue(makeDefaultRoom(roomId))
  }

  return {
    loading,
    viewerSeat,
    setViewerSeat,
    state: toRoomState(roomId, roomValue),
    pendingMove,
    integrityCheck,
    setPlayerName,
    setConnectionState,
    setDigitLength,
    commitSecret,
    startGame,
    submitGuess,
    resolvePendingMove,
    revealSecret,
    startAgain,
    resetRoom,
  }
}
