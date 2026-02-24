export type DigitLength = 3 | 4 | 5

export type PlayerSeat = 'A' | 'B'

export type RoomStatus = 'lobby' | 'active' | 'finished' | 'abandoned'

export type MoveStatus = 'pending_result' | 'resolved'

export type IntegrityStatus = 'pending' | 'verified' | 'failed' | null

export interface GameSettings {
  digitLength: DigitLength
  uniqueDigits: true
  allowLeadingZero: true
}

export interface GuessScore {
  bulls: number
  cows: number
}

export interface SoloGuessRecord extends GuessScore {
  id: string
  guess: string
  turnIndex: number
  createdAt: number
}

export interface SoloGameState {
  status: 'idle' | 'playing' | 'won'
  settings: GameSettings
  secret: string
  input: string
  history: SoloGuessRecord[]
  startedAt: number
  finishedAt: number | null
}

export interface RoomDocData {
  gameKey: '1a2b'
  status: RoomStatus
  createdAt: unknown
  updatedAt: unknown
  createdByUid: string
  hostSeat: PlayerSeat
  settings: GameSettings
  currentTurnSeat: PlayerSeat | null
  winnerSeat: PlayerSeat | null
  integrityStatus: IntegrityStatus
  rematchVersion: number
  lastActivityAt: unknown
}

export interface RoomPlayerData {
  uid: string
  displayName: string
  provider: 'anonymous' | 'google'
  photoURL?: string | null
  joinedAt: unknown
  isConnected: boolean
  lastSeenAt: unknown
  isReadyInLobby: boolean
  secretCommittedAt?: unknown
  secretRevealedAt?: unknown
}

export interface RoomSecretData {
  commitHash: string
  revealedSecret?: string
  salt?: string
  revealedAt?: unknown
}

export interface MoveRecord {
  rematchVersion: number
  turnIndex: number
  attackerSeat: PlayerSeat
  defenderSeat: PlayerSeat
  guess: string
  bulls?: number
  cows?: number
  status: MoveStatus
  createdAt: unknown
  resolvedAt?: unknown
}

export interface RoomState {
  roomId: string
  room: RoomDocData | null
  players: Partial<Record<PlayerSeat, RoomPlayerData>>
  secrets: Partial<Record<PlayerSeat, RoomSecretData>>
  moves: Array<MoveRecord & { id: string }>
}

export interface IntegrityCheckResult {
  status: 'verified' | 'failed' | 'incomplete'
  violations: string[]
}

export const DEFAULT_1A2B_SETTINGS: GameSettings = {
  digitLength: 4,
  uniqueDigits: true,
  allowLeadingZero: true,
}
