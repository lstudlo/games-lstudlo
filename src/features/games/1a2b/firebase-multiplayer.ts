import {
  onSnapshot as onDocSnapshot,
  deleteField,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import { useEffect, useMemo, useRef, useState } from 'react'
import type {
  DigitLength,
  IntegrityCheckResult,
  MoveRecord,
  PlayerSeat,
  RoomPlayerData,
  RoomSecretData,
  RoomState,
} from './domain/types'
import { DEFAULT_1A2B_SETTINGS } from './domain/types'
import { createSalt, scoreGuess, sha256Hex, validateDigits } from './core'
import { readPrefs } from './local-prefs'
import { ensureAnonymousAuth, getAuthProviderLabel, getCurrentUser } from '@/lib/firebase/auth'
import {
  roomDocRef,
  roomMoveDocRef,
  roomMovesCollectionRef,
  roomMovesOrderedQuery,
  roomPlayerDocRef,
  roomPlayersCollectionRef,
  roomSecretDocRef,
  roomSecretsCollectionRef,
} from '@/lib/firebase/firestore'

interface CreateRoomInput {
  roomId: string
  displayName: string
  digitLength: DigitLength
}

export interface FirebaseRoomHookState {
  loading: boolean
  error: string | null
  viewerSeat: PlayerSeat | null
  state: RoomState
  pendingMove: (MoveRecord & { id: string }) | null
  integrityCheck: IntegrityCheckResult
  setPlayerName: (name: string) => Promise<void>
  setDigitLength: (digitLength: DigitLength) => Promise<void>
  commitSecret: (secret: string) => Promise<{ ok: true } | { ok: false; message: string }>
  startGame: () => Promise<{ ok: true } | { ok: false; message: string }>
  submitGuess: (guess: string) => Promise<{ ok: true } | { ok: false; message: string }>
  resolvePendingMove: (bulls: number, cows: number) => Promise<{ ok: true } | { ok: false; message: string }>
  revealSecret: (secret: string, salt?: string) => Promise<{ ok: true } | { ok: false; message: string }>
  startAgain: () => Promise<{ ok: true } | { ok: false; message: string }>
  copyableSalt: string
  refreshSeat: () => Promise<void>
}

function emptyRoomState(roomId: string): RoomState {
  return { roomId, room: null, players: {}, secrets: {}, moves: [] }
}

function trimName(name: string, fallback: string) {
  const value = name.trim().slice(0, 20)
  return value || fallback
}

function inferDisplayName() {
  const user = getCurrentUser()
  if (user?.displayName?.trim()) return trimName(user.displayName, 'Player')
  const prefs = readPrefs()
  if (prefs.playerName.trim()) return trimName(prefs.playerName, 'Player')
  return 'Player'
}

function inferProvider() {
  const provider = getAuthProviderLabel(getCurrentUser())
  return provider === 'google' ? 'google' : 'anonymous'
}

async function ensureUser() {
  await ensureAnonymousAuth()
  const user = getCurrentUser()
  if (!user) throw new Error('Unable to authenticate user.')
  return user
}

export async function createFirebaseRoom(input: CreateRoomInput) {
  const user = await ensureUser()
  const roomRef = roomDocRef(input.roomId)
  const seatARef = roomPlayerDocRef(input.roomId, 'A')

  await runTransaction(roomRef.firestore, async (transaction) => {
    const roomSnap = await transaction.get(roomRef)
    if (roomSnap.exists()) throw new Error('Room ID collision. Try again.')

    transaction.set(roomRef, {
      gameKey: '1a2b',
      status: 'lobby',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdByUid: user.uid,
      hostSeat: 'A',
      settings: { ...DEFAULT_1A2B_SETTINGS, digitLength: input.digitLength },
      currentTurnSeat: null,
      winnerSeat: null,
      integrityStatus: null,
      rematchVersion: 0,
      lastActivityAt: serverTimestamp(),
    })

    transaction.set(seatARef, {
      uid: user.uid,
      displayName: trimName(input.displayName, 'Host'),
      provider: inferProvider(),
      photoURL: user.photoURL ?? null,
      joinedAt: serverTimestamp(),
      isConnected: true,
      lastSeenAt: serverTimestamp(),
      isReadyInLobby: true,
    })
  })

  return input.roomId
}

async function joinRoomIfNeeded(roomId: string) {
  const user = await ensureUser()
  const roomRef = roomDocRef(roomId)
  const seatARef = roomPlayerDocRef(roomId, 'A')
  const seatBRef = roomPlayerDocRef(roomId, 'B')
  let assignedSeat: PlayerSeat | null = null

  await runTransaction(roomRef.firestore, async (transaction) => {
    const [roomSnap, seatASnap, seatBSnap] = await Promise.all([
      transaction.get(roomRef),
      transaction.get(seatARef),
      transaction.get(seatBRef),
    ])

    if (!roomSnap.exists()) throw new Error('Room not found.')
    const roomData = roomSnap.data() as { status?: string }
    if (roomData.status === 'abandoned') throw new Error('Room is no longer active.')

    const preferredName = inferDisplayName()
    const provider = inferProvider()
    const commonPatch = {
      displayName: preferredName,
      provider,
      photoURL: user.photoURL ?? null,
      isConnected: true,
      lastSeenAt: serverTimestamp(),
      isReadyInLobby: true,
    }

    const seatAUid = seatASnap.exists() ? (seatASnap.data() as { uid?: string }).uid : null
    const seatBUid = seatBSnap.exists() ? (seatBSnap.data() as { uid?: string }).uid : null

    if (seatAUid === user.uid) {
      assignedSeat = 'A'
      transaction.update(seatARef, commonPatch)
    } else if (seatBUid === user.uid) {
      assignedSeat = 'B'
      transaction.update(seatBRef, commonPatch)
    } else if (!seatASnap.exists()) {
      assignedSeat = 'A'
      transaction.set(seatARef, { uid: user.uid, joinedAt: serverTimestamp(), ...commonPatch })
    } else if (!seatBSnap.exists()) {
      assignedSeat = 'B'
      transaction.set(seatBRef, { uid: user.uid, joinedAt: serverTimestamp(), ...commonPatch })
    } else {
      throw new Error('Room is full.')
    }

    transaction.update(roomRef, {
      updatedAt: serverTimestamp(),
      lastActivityAt: serverTimestamp(),
    })
  })

  if (!assignedSeat) throw new Error('Failed to join room.')
  return assignedSeat
}

function computeIntegrity(state: RoomState): IntegrityCheckResult {
  const violations: string[] = []
  if (!state.secrets.A?.revealedSecret || !state.secrets.B?.revealedSecret) {
    return { status: 'incomplete', violations }
  }

  for (const move of state.moves) {
    if (move.status !== 'resolved') continue
    if (typeof move.bulls !== 'number' || typeof move.cows !== 'number') continue
    const defenderSecret = state.secrets[move.defenderSeat]?.revealedSecret
    if (!defenderSecret) continue
    const scored = scoreGuess(defenderSecret, move.guess)
    if (scored.bulls !== move.bulls || scored.cows !== move.cows) {
      violations.push(`Move ${move.turnIndex} conflicts with seat ${move.defenderSeat} reveal.`)
    }
  }

  return violations.length ? { status: 'failed', violations } : { status: 'verified', violations: [] }
}

export function useFirebaseRoom(roomId: string): FirebaseRoomHookState {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [viewerSeat, setViewerSeat] = useState<PlayerSeat | null>(null)
  const [copyableSalt, setCopyableSalt] = useState('')
  const [state, setState] = useState<RoomState>(() => emptyRoomState(roomId))
  const seatRef = useRef<PlayerSeat | null>(null)

  const refreshSeat = async () => {
    try {
      setError(null)
      const seat = await joinRoomIfNeeded(roomId)
      seatRef.current = seat
      setViewerSeat(seat)
    } catch (joinError) {
      setError(joinError instanceof Error ? joinError.message : 'Unable to join room.')
    }
  }

  useEffect(() => {
    let alive = true
    let unsubRoom: () => void = () => {}
    let unsubPlayers: () => void = () => {}
    let unsubOwnSecret: () => void = () => {}
    let unsubMoves: () => void = () => {}

    setLoading(true)
    setError(null)
    setState(emptyRoomState(roomId))

    void (async () => {
      await refreshSeat()
      if (!alive || !seatRef.current) {
        if (alive) setLoading(false)
        return
      }

      unsubRoom = onSnapshot(
        roomDocRef(roomId),
        (snapshot) => {
          if (!alive) return
          setState((previous) => ({
            ...previous,
            room: snapshot.exists() ? (snapshot.data() as RoomState['room']) : null,
          }))
          setLoading(false)
        },
        (snapshotError) => {
          if (!alive) return
          setError(snapshotError.message)
          setLoading(false)
        },
      )

      unsubPlayers = onSnapshot(roomPlayersCollectionRef(roomId), (snapshot) => {
        if (!alive) return
        const players: RoomState['players'] = {}
        snapshot.forEach((document) => {
          players[document.id as PlayerSeat] = document.data() as RoomPlayerData
        })
        setState((previous) => ({ ...previous, players }))
      })

      const ownSeat = seatRef.current
      unsubOwnSecret = onDocSnapshot(
        roomSecretDocRef(roomId, ownSeat),
        (snapshot) => {
          if (!alive) return
          setState((previous) => {
            const nextSecrets = { ...previous.secrets }
            if (snapshot.exists()) {
              nextSecrets[ownSeat] = snapshot.data() as RoomSecretData
            } else {
              delete nextSecrets[ownSeat]
            }
            return { ...previous, secrets: nextSecrets }
          })
        },
        () => {
          // Own secret doc may not exist yet; no-op until the player commits.
        },
      )

      unsubMoves = onSnapshot(roomMovesOrderedQuery(roomId), (snapshot) => {
        if (!alive) return
        const moves = snapshot.docs.map((document) => ({ id: document.id, ...(document.data() as MoveRecord) }))
        setState((previous) => ({ ...previous, moves }))
      })

    })()

    const heartbeat = window.setInterval(() => {
      const seat = seatRef.current
      if (!seat) return
      void updateDoc(roomPlayerDocRef(roomId, seat), {
        isConnected: true,
        lastSeenAt: serverTimestamp(),
      }).catch(() => undefined)
    }, 15000)

    return () => {
      alive = false
      window.clearInterval(heartbeat)
      const seat = seatRef.current
      if (seat) {
        void updateDoc(roomPlayerDocRef(roomId, seat), {
          isConnected: false,
          lastSeenAt: serverTimestamp(),
        }).catch(() => undefined)
      }
      unsubRoom()
      unsubPlayers()
      unsubOwnSecret()
      unsubMoves()
    }
  }, [roomId])

  useEffect(() => {
    if (!viewerSeat) return

    const opponentSeat: PlayerSeat = viewerSeat === 'A' ? 'B' : 'A'

    if (state.room?.status !== 'finished') {
      setState((previous) => {
        if (!previous.secrets[opponentSeat]) return previous
        const nextSecrets = { ...previous.secrets }
        delete nextSecrets[opponentSeat]
        return { ...previous, secrets: nextSecrets }
      })
      return
    }

    const unsubscribe = onDocSnapshot(
      roomSecretDocRef(roomId, opponentSeat),
      (snapshot) => {
        setState((previous) => {
          const nextSecrets = { ...previous.secrets }
          if (snapshot.exists()) {
            nextSecrets[opponentSeat] = snapshot.data() as RoomSecretData
          } else {
            delete nextSecrets[opponentSeat]
          }
          return { ...previous, secrets: nextSecrets }
        })
      },
      (snapshotError) => {
        setError(snapshotError.message)
      },
    )

    return () => unsubscribe()
  }, [roomId, state.room?.status, viewerSeat])

  const currentRematchVersion = state.room?.rematchVersion
  const movesForCurrentGame = useMemo(
    () =>
      state.moves.filter((move) =>
        currentRematchVersion === undefined ? true : move.rematchVersion === currentRematchVersion,
      ),
    [currentRematchVersion, state.moves],
  )

  const pendingMove = useMemo(
    () => [...movesForCurrentGame].reverse().find((move) => move.status === 'pending_result') ?? null,
    [movesForCurrentGame],
  )

  const integrityCheck = useMemo(() => computeIntegrity({ ...state, moves: movesForCurrentGame }), [movesForCurrentGame, state])

  const requireSeat = () => {
    if (!viewerSeat) throw new Error('Joining room...')
    return viewerSeat
  }

  const setPlayerName = async (name: string) => {
    const seat = requireSeat()
    await updateDoc(roomPlayerDocRef(roomId, seat), {
      displayName: trimName(name, `Seat ${seat}`),
      isReadyInLobby: true,
      lastSeenAt: serverTimestamp(),
    })
  }

  const setDigitLength = async (digitLength: DigitLength) => {
    await runTransaction(roomDocRef(roomId).firestore, async (transaction) => {
      const roomSnap = await transaction.get(roomDocRef(roomId))
      if (!roomSnap.exists()) throw new Error('Room not found.')
      const room = roomSnap.data() as { status?: string }
      if (room.status !== 'lobby') throw new Error('Digit length can only be changed in lobby.')
      transaction.update(roomDocRef(roomId), {
        'settings.digitLength': digitLength,
        updatedAt: serverTimestamp(),
        lastActivityAt: serverTimestamp(),
      })
    })
  }

  const commitSecret = async (secret: string) => {
    try {
      const seat = requireSeat()
      const room = state.room
      if (!room) throw new Error('Room state not ready.')
      const validation = validateDigits(secret, room.settings.digitLength)
      if (!validation.ok) throw new Error(validation.message)
      const salt = createSalt()
      const commitHash = await sha256Hex(`${secret}${salt}`)

      await setDoc(roomSecretDocRef(roomId, seat), { commitHash, salt }, { merge: true })
      await updateDoc(roomPlayerDocRef(roomId, seat), { secretCommittedAt: serverTimestamp() })
      await updateDoc(roomDocRef(roomId), { updatedAt: serverTimestamp(), lastActivityAt: serverTimestamp() })
      setCopyableSalt(salt)
      return { ok: true as const }
    } catch (commitError) {
      return { ok: false as const, message: commitError instanceof Error ? commitError.message : 'Unable to commit secret.' }
    }
  }

  const startGame = async () => {
    try {
      await runTransaction(roomDocRef(roomId).firestore, async (transaction) => {
        const [roomSnap, aSnap, bSnap] = await Promise.all([
          transaction.get(roomDocRef(roomId)),
          transaction.get(roomPlayerDocRef(roomId, 'A')),
          transaction.get(roomPlayerDocRef(roomId, 'B')),
        ])
        if (!roomSnap.exists()) throw new Error('Room not found.')
        const room = roomSnap.data() as { status?: string; hostSeat?: PlayerSeat }
        if (room.status !== 'lobby') throw new Error('Room is not in lobby state.')
        if (!aSnap.exists() || !bSnap.exists()) throw new Error('Two players are required.')
        const aPlayer = aSnap.data() as { secretCommittedAt?: unknown }
        const bPlayer = bSnap.data() as { secretCommittedAt?: unknown }
        if (!aPlayer.secretCommittedAt || !bPlayer.secretCommittedAt) {
          throw new Error('Both players must commit secrets first.')
        }

        transaction.update(roomDocRef(roomId), {
          status: 'active',
          currentTurnSeat: room.hostSeat ?? 'A',
          winnerSeat: null,
          integrityStatus: 'pending',
          updatedAt: serverTimestamp(),
          lastActivityAt: serverTimestamp(),
        })
      })
      return { ok: true as const }
    } catch (startError) {
      return { ok: false as const, message: startError instanceof Error ? startError.message : 'Unable to start game.' }
    }
  }

  const submitGuess = async (guess: string) => {
    try {
      const seat = requireSeat()
      const room = state.room
      if (!room) throw new Error('Room state not ready.')
      if (room.status !== 'active') throw new Error('Game is not active.')
      if (room.currentTurnSeat !== seat) throw new Error('It is not your turn.')
      if (pendingMove) throw new Error('Resolve the pending guess first.')
      const validation = validateDigits(guess, room.settings.digitLength)
      if (!validation.ok) throw new Error(validation.message)

      const turnIndex = movesForCurrentGame.length + 1
      const moveId = `r${room.rematchVersion}-t${turnIndex}`
      await setDoc(roomMoveDocRef(roomId, moveId), {
        rematchVersion: room.rematchVersion,
        turnIndex,
        attackerSeat: seat,
        defenderSeat: seat === 'A' ? 'B' : 'A',
        guess,
        status: 'pending_result',
        createdAt: serverTimestamp(),
      })
      await updateDoc(roomDocRef(roomId), { updatedAt: serverTimestamp(), lastActivityAt: serverTimestamp() })
      return { ok: true as const }
    } catch (submitError) {
      return { ok: false as const, message: submitError instanceof Error ? submitError.message : 'Unable to submit guess.' }
    }
  }

  const resolvePendingMove = async (bulls: number, cows: number) => {
    try {
      const seat = requireSeat()
      const room = state.room
      if (!room) throw new Error('Room state not ready.')
      if (!pendingMove) throw new Error('No pending move.')
      if (pendingMove.defenderSeat !== seat) throw new Error('Only the defender can resolve the guess.')
      if (bulls < 0 || cows < 0 || bulls + cows > room.settings.digitLength) throw new Error('Invalid A/B values.')

      await runTransaction(roomDocRef(roomId).firestore, async (transaction) => {
        const [roomSnap, moveSnap] = await Promise.all([
          transaction.get(roomDocRef(roomId)),
          transaction.get(roomMoveDocRef(roomId, pendingMove.id)),
        ])
        if (!roomSnap.exists() || !moveSnap.exists()) throw new Error('Room or move not found.')
        const roomData = roomSnap.data() as { status?: string; settings?: { digitLength?: number } }
        const move = moveSnap.data() as MoveRecord
        if (roomData.status !== 'active') throw new Error('Game is not active.')
        if (move.status !== 'pending_result') throw new Error('Move already resolved.')

        const win = bulls === (roomData.settings?.digitLength ?? room.settings.digitLength)
        transaction.update(roomMoveDocRef(roomId, pendingMove.id), {
          bulls,
          cows,
          status: 'resolved',
          resolvedAt: serverTimestamp(),
        })
        transaction.update(roomDocRef(roomId), {
          status: win ? 'finished' : 'active',
          winnerSeat: win ? move.attackerSeat : null,
          currentTurnSeat: win ? null : move.defenderSeat,
          updatedAt: serverTimestamp(),
          lastActivityAt: serverTimestamp(),
        })
      })
      return { ok: true as const }
    } catch (resolveError) {
      return { ok: false as const, message: resolveError instanceof Error ? resolveError.message : 'Unable to resolve guess.' }
    }
  }

  const revealSecret = async (secret: string, saltOverride?: string) => {
    try {
      const seat = requireSeat()
      const room = state.room
      if (!room) throw new Error('Room state not ready.')
      const validation = validateDigits(secret, room.settings.digitLength)
      if (!validation.ok) throw new Error(validation.message)

      const committed = state.secrets[seat]
      if (!committed?.commitHash) throw new Error('No committed secret found.')
      const salt = (saltOverride ?? committed.salt ?? copyableSalt).trim()
      if (!salt) throw new Error('Salt is required for reveal.')
      const digest = await sha256Hex(`${secret}${salt}`)
      if (digest !== committed.commitHash) throw new Error('Reveal does not match committed hash.')

      await setDoc(roomSecretDocRef(roomId, seat), { revealedSecret: secret, salt, revealedAt: serverTimestamp() }, { merge: true })
      await updateDoc(roomPlayerDocRef(roomId, seat), { secretRevealedAt: serverTimestamp() })

      return { ok: true as const }
    } catch (revealError) {
      return { ok: false as const, message: revealError instanceof Error ? revealError.message : 'Unable to reveal secret.' }
    }
  }

  const startAgain = async () => {
    try {
      const room = state.room
      if (!room) throw new Error('Room not ready.')
      const batch = writeBatch(roomDocRef(roomId).firestore)

      const movesSnapshot = await getDocs(query(roomMovesCollectionRef(roomId), orderBy('turnIndex', 'asc')))
      movesSnapshot.forEach((docSnap) => batch.delete(docSnap.ref))

      const secretsSnapshot = await getDocs(roomSecretsCollectionRef(roomId))
      secretsSnapshot.forEach((docSnap) => batch.delete(docSnap.ref))

      batch.update(roomDocRef(roomId), {
        status: 'lobby',
        currentTurnSeat: null,
        winnerSeat: null,
        integrityStatus: null,
        rematchVersion: room.rematchVersion + 1,
        updatedAt: serverTimestamp(),
        lastActivityAt: serverTimestamp(),
      })

      for (const seat of ['A', 'B'] as const) {
        if (state.players[seat]) {
          batch.update(roomPlayerDocRef(roomId, seat), {
            secretCommittedAt: deleteField(),
            secretRevealedAt: deleteField(),
            isReadyInLobby: true,
            lastSeenAt: serverTimestamp(),
          })
        }
      }

      await batch.commit()
      return { ok: true as const }
    } catch (resetError) {
      return { ok: false as const, message: resetError instanceof Error ? resetError.message : 'Unable to start again.' }
    }
  }

  return {
    loading,
    error,
    viewerSeat,
    state: { ...state, moves: movesForCurrentGame },
    pendingMove,
    integrityCheck,
    setPlayerName,
    setDigitLength,
    commitSecret,
    startGame,
    submitGuess,
    resolvePendingMove,
    revealSecret,
    startAgain,
    copyableSalt,
    refreshSeat,
  }
}
