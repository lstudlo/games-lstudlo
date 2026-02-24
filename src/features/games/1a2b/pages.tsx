import { Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowLeft,
  ArrowRightLeft,
  Check,
  Clock3,
  Copy,
  KeyRound,
  Loader2,
  LogIn,
  RefreshCw,
  Sparkles,
  Sword,
  Trophy,
  Users,
} from 'lucide-react'
import { startTransition, useEffect, useRef, useState } from 'react'
import type {
  DigitLength,
  IntegrityCheckResult,
  MoveRecord,
  PlayerSeat,
  SoloGameState,
} from './domain/types'
import {
  DIGIT_LENGTH_OPTIONS,
  elapsedSeconds,
  formatElapsed,
  formatScore,
  generateSecret,
  nowMs,
  parseRoomInput,
  randomRoomId,
  scoreGuess,
  validateDigits,
} from './core'
import { readPrefs, writePrefs, writeRoomDraft } from './local-prefs'
import { useMockRoom } from './local-room'
import { createFirebaseRoom } from './firebase-multiplayer'
import { getAuthProviderLabel, signInWithGoogle, subscribeToAuthState } from '@/lib/firebase/auth'
import { getFirebaseConfigErrorMessage, isFirebaseConfigured } from '@/lib/firebase/client'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

interface SoloGuessRow {
  id: string
  guess: string
  bulls: number
  cows: number
  createdAt: number
  turnIndex: number
}

interface SoloController {
  state: SoloGameState
  elapsed: string
  error: string | null
  setDigitLength: (digitLength: DigitLength) => void
  setInput: (value: string) => void
  onInputKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => void
  submitGuess: () => void
  resetGame: () => void
  toggleReveal: () => void
  isSecretVisible: boolean
}

function useOneA2BPrefs() {
  const [prefs, setPrefs] = useState(() => readPrefs())

  useEffect(() => {
    writePrefs(prefs)
  }, [prefs])

  return {
    prefs,
    setPlayerName: (playerName: string) => setPrefs((previous) => ({ ...previous, playerName })),
    setDigitLength: (digitLength: DigitLength) =>
      setPrefs((previous) => ({ ...previous, digitLength })),
  }
}

function createSoloState(digitLength: DigitLength): SoloGameState {
  return {
    status: 'playing',
    settings: {
      digitLength,
      uniqueDigits: true,
      allowLeadingZero: true,
    },
    secret: generateSecret(digitLength),
    input: '',
    history: [],
    startedAt: nowMs(),
    finishedAt: null,
  }
}

function useSoloGame(initialDigitLength: DigitLength): SoloController {
  const [state, setState] = useState<SoloGameState>(() => createSoloState(initialDigitLength))
  const [error, setError] = useState<string | null>(null)
  const [isSecretVisible, setSecretVisible] = useState(false)
  const [clock, setClock] = useState(() => nowMs())

  useEffect(() => {
    if (state.status === 'won') return
    const timer = window.setInterval(() => setClock(nowMs()), 1000)
    return () => window.clearInterval(timer)
  }, [state.status])

  const elapsed = formatElapsed(elapsedSeconds(state.startedAt, state.finishedAt ?? clock))

  const setDigitLength = (digitLength: DigitLength) => {
    setError(null)
    setSecretVisible(false)
    setState(createSoloState(digitLength))
  }

  const setInput = (value: string) => {
    const digitsOnly = value.replace(/\D/g, '').slice(0, state.settings.digitLength)
    setState((previous) => ({ ...previous, input: digitsOnly }))
    if (error) setError(null)
  }

  const submitGuess = () => {
    if (state.status === 'won') {
      return
    }

    const validation = validateDigits(state.input, state.settings.digitLength)
    if (!validation.ok) {
      setError(validation.message)
      return
    }

    const score = scoreGuess(state.secret, state.input)
    const turnIndex = state.history.length + 1
    const createdAt = nowMs()
    const nextRow: SoloGuessRow = {
      id: `solo-${turnIndex}-${createdAt}`,
      guess: state.input,
      bulls: score.bulls,
      cows: score.cows,
      turnIndex,
      createdAt,
    }

    setState((previous) => ({
      ...previous,
      history: [...previous.history, nextRow],
      input: '',
      status: score.bulls === previous.settings.digitLength ? 'won' : previous.status,
      finishedAt: score.bulls === previous.settings.digitLength ? createdAt : previous.finishedAt,
    }))
    setError(null)
  }

  const onInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      submitGuess()
    }
  }

  return {
    state,
    elapsed,
    error,
    setDigitLength,
    setInput,
    onInputKeyDown,
    submitGuess,
    resetGame: () => {
      setError(null)
      setSecretVisible(false)
      setState(createSoloState(state.settings.digitLength))
    },
    toggleReveal: () => setSecretVisible((value) => !value),
    isSecretVisible,
  }
}

function useFirebaseAuthPreview() {
  const configured = isFirebaseConfigured()
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [userLabel, setUserLabel] = useState('anonymous')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!configured) {
      setStatus('idle')
      setError(null)
      setUserLabel('anonymous')
      return
    }

    setStatus('loading')
    const unsubscribe = subscribeToAuthState((user) => {
      setUserLabel(getAuthProviderLabel(user))
      setStatus('ready')
    })

    return () => unsubscribe()
  }, [configured])

  const signInGoogle = async () => {
    if (!configured) {
      setError(getFirebaseConfigErrorMessage())
      return
    }

    try {
      setError(null)
      setStatus('loading')
      await signInWithGoogle()
      setStatus('ready')
    } catch (signInError) {
      setStatus('error')
      setError(signInError instanceof Error ? signInError.message : 'Unable to sign in with Google.')
    }
  }

  return { configured, status, userLabel, error, signInGoogle }
}

export function OneA2BHubPage() {
  const navigate = useNavigate()
  const { prefs, setDigitLength, setPlayerName } = useOneA2BPrefs()
  const authPreview = useFirebaseAuthPreview()
  const [joinInput, setJoinInput] = useState('')
  const [joinError, setJoinError] = useState<string | null>(null)
  const [creatingRoom, setCreatingRoom] = useState(false)

  const createRoom = async () => {
    const roomId = randomRoomId()
    const hostName = prefs.playerName.trim() || 'Host'

    writeRoomDraft({
      roomId,
      hostName,
      digitLength: prefs.digitLength,
    })

    if (isFirebaseConfigured()) {
      try {
        setCreatingRoom(true)
        await createFirebaseRoom({ roomId, displayName: hostName, digitLength: prefs.digitLength })
      } catch (createError) {
        setJoinError(createError instanceof Error ? createError.message : 'Unable to create room.')
        setCreatingRoom(false)
        return
      }
    }

    startTransition(() => {
      navigate({ to: '/games/1a2b/room/$roomId', params: { roomId } })
    })
    setCreatingRoom(false)
  }

  const joinRoom = () => {
    const roomId = parseRoomInput(joinInput)
    if (!roomId) {
      setJoinError('Paste a valid room URL or room ID.')
      return
    }

    setJoinError(null)
    startTransition(() => {
      navigate({ to: '/games/1a2b/room/$roomId', params: { roomId } })
    })
  }

  return (
    <section className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl border border-border/70 bg-card/70 p-6 shadow-sm backdrop-blur md:p-8">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(210,180,140,0.14),transparent_45%),radial-gradient(circle_at_82%_24%,rgba(100,116,139,0.12),transparent_40%)]" />
        <div className="relative grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
          <div className="space-y-4 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-500">
            <Badge variant="secondary" className="rounded-full px-3 py-1 text-[11px] tracking-[0.14em] uppercase">
              1A2B · Bulls & Cows
            </Badge>
            <div className="space-y-2">
              <h1 className="font-display text-4xl leading-[0.95] tracking-tight md:text-6xl">
                Quiet logic,
                <br />
                sharp feedback.
              </h1>
              <p className="max-w-xl text-sm leading-6 text-muted-foreground md:text-base">
                Play against the computer or create a shareable room for alternating turns. Supports
                3, 4, and 5 digits with unique-number validation and guess history.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
              <Badge variant="outline" className="rounded-full">Leading zero allowed</Badge>
              <Badge variant="outline" className="rounded-full">Unique digits only</Badge>
              <Badge variant="outline" className="rounded-full">Shareable room URL</Badge>
            </div>
          </div>

          <Card className="border-white/60 bg-background/90 shadow-[0_24px_80px_-50px_rgba(15,23,42,0.35)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-4 motion-safe:duration-700">
            <CardHeader className="gap-1">
              <CardTitle className="text-lg">Quick Setup</CardTitle>
              <CardDescription>Set your PvP name and preferred digit length.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="pvp-name">Player name (for Vs Player)</Label>
                <Input
                  id="pvp-name"
                  value={prefs.playerName}
                  onChange={(event) => setPlayerName(event.target.value.slice(0, 20))}
                  placeholder="e.g. Lightiichen"
                  autoComplete="nickname"
                />
              </div>

              <div className="grid gap-2">
                <Label>Digit length</Label>
                <DigitLengthSelect value={prefs.digitLength} onValueChange={setDigitLength} />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1fr_0.9fr]">
        <ModeCard
          icon={<Sword className="size-4" />}
          title="Vs Computer"
          description="Single-player board with keyboard input, history, timer, reset, and reveal toggle."
          action={
            <Link to="/games/1a2b/computer" search={{}} className="inline-block">
              <Button className="w-full justify-between rounded-full px-4">
                Start Solo
                <ArrowRightLeft className="size-4" />
              </Button>
            </Link>
          }
        />

        <ModeCard
          icon={<Users className="size-4" />}
          title="Vs Player"
          description="Create a room link now. In phase 5 this route will be backed by Firebase multiplayer."
          action={
            <Button onClick={() => void createRoom()} className="w-full justify-between rounded-full px-4" disabled={creatingRoom}>
              Create Room URL
              {creatingRoom ? <Loader2 className="size-4 animate-spin" /> : <ArrowRightLeft className="size-4" />}
            </Button>
          }
          footer="Tip: set your name first so the room opens with the host pre-filled."
        />

        <Card className="relative overflow-hidden border-border/70 bg-card/80 backdrop-blur">
          <CardHeader className="gap-1">
            <CardTitle className="text-base">Join Existing Room</CardTitle>
            <CardDescription>Paste a room URL or just the room ID.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input
              value={joinInput}
              onChange={(event) => {
                setJoinInput(event.target.value)
                if (joinError) setJoinError(null)
              }}
              placeholder="https://.../games/1a2b/room/ABCDEFGH"
            />
            {joinError ? <p className="text-xs text-destructive">{joinError}</p> : null}
            <Button variant="outline" onClick={joinRoom} className="w-full rounded-full">
              Join Room
            </Button>
          </CardContent>
          <Separator />
          <CardFooter className="flex-col items-start gap-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <Sparkles className="size-3.5" />
              QoL: history, digit length switch, reset/start again, keyboard support, copy-link.
            </div>
          </CardFooter>
        </Card>
      </div>

      <Card className="border-border/70 bg-card/65">
        <CardHeader className="gap-1">
          <CardTitle className="flex items-center gap-2 text-base">
            <LogIn className="size-4" />
            Firebase Auth Preview
          </CardTitle>
          <CardDescription>
            Google login is optional for multiplayer. Anonymous guest auth stays silent and is only used when entering multiplayer flows.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={authPreview.configured ? 'secondary' : 'outline'}>
              {authPreview.configured ? 'Firebase config detected' : 'Firebase config missing'}
            </Badge>
            <Badge variant="outline">Current auth label: {authPreview.userLabel}</Badge>
          </div>
          {authPreview.error ? <p className="text-destructive">{authPreview.error}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={() => void authPreview.signInGoogle()}
              disabled={authPreview.status === 'loading'}
            >
              {authPreview.status === 'loading' ? <Loader2 className="size-4 animate-spin" /> : <LogIn className="size-4" />}
              Sign in with Google
            </Button>
            <p className="self-center text-xs text-muted-foreground">No startup auth is triggered here.</p>
          </div>
        </CardContent>
      </Card>
    </section>
  )
}

export function OneA2BSoloPage() {
  const { prefs, setDigitLength } = useOneA2BPrefs()
  const game = useSoloGame(prefs.digitLength)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [game.state.settings.digitLength, game.state.history.length, game.state.status])

  useEffect(() => {
    if (game.state.settings.digitLength !== prefs.digitLength) {
      setDigitLength(game.state.settings.digitLength)
    }
  }, [game.state.settings.digitLength, prefs.digitLength, setDigitLength])

  const latestRow = game.state.history.at(-1)

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs tracking-[0.14em] uppercase text-muted-foreground">1A2B / Vs Computer</p>
          <h1 className="font-display text-3xl tracking-tight md:text-4xl">Play the puzzle</h1>
        </div>
        <Link to="/games/1a2b">
          <Button variant="ghost" className="rounded-full">
            <ArrowLeft className="size-4" />
            Back to hub
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <Card className="relative overflow-hidden border-border/70 bg-card/80 shadow-sm">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-amber-50/80 to-transparent dark:from-amber-950/20" />
          <CardHeader className="relative gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="rounded-full">{game.state.settings.digitLength} digits</Badge>
              <Badge variant="outline" className="rounded-full">Unique digits</Badge>
              <Badge variant="outline" className="rounded-full">Leading zero allowed</Badge>
            </div>
            <CardTitle className="text-xl">Guess the hidden number</CardTitle>
            <CardDescription>
              Enter a {game.state.settings.digitLength}-digit guess. A = right digit & position, B = right digit wrong position.
            </CardDescription>
          </CardHeader>
          <CardContent className="relative space-y-5">
            <div className="grid gap-3 sm:grid-cols-[auto_1fr_auto] sm:items-end">
              <div className="grid gap-2">
                <Label>Digits</Label>
                <DigitLengthSelect value={game.state.settings.digitLength} onValueChange={game.setDigitLength} />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="solo-guess">Current guess</Label>
                <Input
                  id="solo-guess"
                  ref={inputRef}
                  value={game.state.input}
                  onChange={(event) => game.setInput(event.target.value)}
                  onKeyDown={game.onInputKeyDown}
                  maxLength={game.state.settings.digitLength}
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder={'•'.repeat(game.state.settings.digitLength)}
                  className={cn(
                    'h-11 rounded-xl text-lg tracking-[0.3em] tabular-nums',
                    game.error ? 'border-destructive/70 ring-2 ring-destructive/10' : '',
                  )}
                  aria-invalid={Boolean(game.error)}
                />
              </div>

              <Button onClick={game.submitGuess} className="h-11 rounded-xl px-5">
                Submit
              </Button>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              <kbd className="rounded-md border bg-muted px-2 py-1">0-9</kbd>
              <kbd className="rounded-md border bg-muted px-2 py-1">Backspace</kbd>
              <kbd className="rounded-md border bg-muted px-2 py-1">Enter</kbd>
              <span className="self-center text-muted-foreground">Keyboard-friendly input</span>
            </div>

            {game.error ? <p className="text-sm text-destructive">{game.error}</p> : null}

            <div className="grid gap-3 rounded-2xl border border-border/70 bg-background/70 p-4 md:grid-cols-3">
              <Stat label="Attempts" value={String(game.state.history.length)} />
              <Stat label="Elapsed" value={game.elapsed} icon={<Clock3 className="size-3.5" />} />
              <Stat
                label="Latest"
                value={latestRow ? formatScore({ bulls: latestRow.bulls, cows: latestRow.cows }) : '—'}
              />
            </div>

            {game.state.status === 'won' ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-emerald-900 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2">
                <div className="flex items-start gap-3">
                  <Trophy className="mt-0.5 size-5" />
                  <div>
                    <p className="font-medium">Solved in {game.state.history.length} guesses</p>
                    <p className="text-sm opacity-80">Start again to generate a fresh secret.</p>
                  </div>
                </div>
              </div>
            ) : null}
          </CardContent>
          <Separator />
          <CardFooter className="flex flex-wrap gap-2">
            <Button onClick={game.resetGame} variant="outline" className="rounded-full">
              <RefreshCw className="size-4" />
              Reset game
            </Button>
            <Button onClick={game.toggleReveal} variant="ghost" className="rounded-full">
              <KeyRound className="size-4" />
              {game.isSecretVisible ? 'Hide answer' : 'Reveal answer'}
            </Button>
            {game.isSecretVisible ? (
              <Badge variant="secondary" className="rounded-full tracking-[0.22em] tabular-nums">
                {game.state.secret}
              </Badge>
            ) : null}
          </CardFooter>
        </Card>

        <Card className="border-border/70 bg-card/70">
          <CardHeader className="gap-1">
            <CardTitle className="text-lg">Guess History</CardTitle>
            <CardDescription>Newest guesses appear at the top with animated insertion.</CardDescription>
          </CardHeader>
          <CardContent>
            {game.state.history.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No guesses yet. Start with a unique {game.state.settings.digitLength}-digit number.
              </div>
            ) : (
              <HistoryTable rows={[...game.state.history].reverse() as Array<MoveRecord & { id: string; guess: string; bulls: number; cows: number; turnIndex: number }>} />
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  )
}

export function OneA2BDemoRoomPage(props: { roomId: string }) {
  const navigate = useNavigate()
  const room = useMockRoom(props.roomId)
  const [guessInput, setGuessInput] = useState('')
  const [secrets, setSecrets] = useState<Record<PlayerSeat, { secret: string; salt: string }>>({
    A: { secret: '', salt: '' },
    B: { secret: '', salt: '' },
  })
  const [toast, setToast] = useState<string | null>(null)
  const autoResolvedPendingMoveRef = useRef<string | null>(null)
  const roomData = room.state.room
  const playerA = room.state.players.A
  const playerB = room.state.players.B
  const shareUrl = typeof window === 'undefined' ? '' : window.location.href

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 1800)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    setGuessInput('')
  }, [room.pendingMove?.id, roomData?.status])

  useEffect(() => {
    const activeSeat = room.viewerSeat
    if (!secrets[activeSeat].salt) {
      const storedSalt = room.state.secrets[activeSeat]?.salt
      if (storedSalt) {
        setSecrets((previous) => ({
          ...previous,
          [activeSeat]: { ...previous[activeSeat], salt: storedSalt },
        }))
      }
    }
  }, [room.viewerSeat, room.state.secrets, secrets])

  useEffect(() => {
    const activeRoom = room.state.room
    const pendingMove = room.pendingMove
    if (!activeRoom || activeRoom.status !== 'active' || !pendingMove || pendingMove.defenderSeat !== room.viewerSeat) {
      autoResolvedPendingMoveRef.current = null
      return
    }
    if (autoResolvedPendingMoveRef.current === pendingMove.id) return

    const secret = secrets[room.viewerSeat].secret.trim()
    const validation = validateDigits(secret, activeRoom.settings.digitLength)
    if (!validation.ok) return

    autoResolvedPendingMoveRef.current = pendingMove.id
    const score = scoreGuess(secret, pendingMove.guess)
    const result = room.resolvePendingMove(room.viewerSeat, score.bulls, score.cows)
    if (!result.ok) {
      autoResolvedPendingMoveRef.current = null
      setToast(result.message)
      return
    }
    setToast(`Auto-resolved ${formatScore(score)}`)
  }, [room.pendingMove, room.resolvePendingMove, room.state.room, room.viewerSeat, secrets])

  const handleCopy = async () => {
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      setToast('Room link copied')
    } catch {
      setToast('Copy failed')
    }
  }

  const submitGuess = () => {
    const result = room.submitGuess(room.viewerSeat, guessInput)
    if (!result.ok) {
      setToast(result.message)
      return
    }
    setGuessInput('')
  }

  if (room.loading || !roomData) {
    return (
      <section className="space-y-4">
        <Skeleton className="h-10 w-44 rounded-xl" />
        <Skeleton className="h-36 w-full rounded-2xl" />
        <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
          <Skeleton className="h-64 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      </section>
    )
  }

  const digitLength = roomData.settings.digitLength
  const viewerPlayer = room.state.players[room.viewerSeat]
  const pendingForViewerToResolve = room.pendingMove && room.pendingMove.defenderSeat === room.viewerSeat
  const viewerCanGuess = roomData.status === 'active' && roomData.currentTurnSeat === room.viewerSeat && !room.pendingMove
  const pendingIncomingGuess = pendingForViewerToResolve ? room.pendingMove : null
  const pendingOutgoingGuess = room.pendingMove && room.pendingMove.attackerSeat === room.viewerSeat ? room.pendingMove : null
  const viewerSecretDraft = secrets[room.viewerSeat].secret.trim()
  const viewerSecretValidation = roomData.status === 'active'
    ? validateDigits(viewerSecretDraft, digitLength)
    : null
  const previewIncomingScore = pendingIncomingGuess && viewerSecretValidation?.ok
    ? scoreGuess(viewerSecretDraft, pendingIncomingGuess.guess)
    : null

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs tracking-[0.14em] uppercase text-muted-foreground">1A2B / Multiplayer Room</p>
          <h1 className="font-display text-3xl tracking-tight md:text-4xl">Room {props.roomId}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/games/1a2b">
            <Button variant="ghost" className="rounded-full">
              <ArrowLeft className="size-4" />
              Back
            </Button>
          </Link>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" className="rounded-full">Leave room</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Leave room?</DialogTitle>
                <DialogDescription>
                  This frontend demo room state is local to your browser. Leaving keeps the local data unless you reset the room.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline" onClick={() => room.resetRoom()}>Reset local room</Button>
                <Button onClick={() => navigate({ to: '/games/1a2b' })}>Back to hub</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Card className="overflow-hidden border-border/70 bg-card/80">
        <CardHeader className="gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="rounded-full">Frontend demo mode</Badge>
              <Badge variant="outline" className="rounded-full">Firebase sync arrives in phase 5</Badge>
              <Badge variant="outline" className="rounded-full">{digitLength} digits</Badge>
            </div>
            <div className="flex items-center gap-2">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button size="sm" variant="outline" className="rounded-full" onClick={() => void handleCopy()}>
                    <Copy className="size-4" />
                    Copy link
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Share this room URL with another player.</TooltipContent>
              </Tooltip>
            </div>
          </div>
          <div className="grid gap-2 md:grid-cols-[1fr_auto] md:items-center">
            <div className="text-sm text-muted-foreground">
              Both players can edit lobby settings before start (last change wins). Alternate turns begin with seat A.
            </div>
            <Tabs value={room.viewerSeat} onValueChange={(value) => room.setViewerSeat(value as PlayerSeat)}>
              <TabsList className="rounded-full" variant="default">
                <TabsTrigger value="A" className="rounded-full">View as A</TabsTrigger>
                <TabsTrigger value="B" className="rounded-full">View as B</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </CardHeader>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-4">
          <Card className="border-border/70 bg-card/70">
            <CardHeader>
              <CardTitle className="text-lg">Players</CardTitle>
              <CardDescription>Presence badge is best-effort in this demo and will map to Firestore state in phase 5.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2">
              <PlayerSeatPanel
                seat="A"
                viewerSeat={room.viewerSeat}
                player={playerA}
                secret={room.state.secrets.A}
                editable={roomData.status === 'lobby'}
                onNameChange={(value) => room.setPlayerName('A', value)}
                onConnectionToggle={(connected) => room.setConnectionState('A', connected)}
                secretDraft={secrets.A}
                onSecretDraftChange={(next) => setSecrets((previous) => ({ ...previous, A: next }))}
                onCommitSecret={async () => {
                  const result = await room.commitSecret('A', secrets.A.secret)
                  setToast(result.ok ? 'Seat A secret committed' : result.message)
                }}
                onReveal={async () => {
                  const result = await room.revealSecret('A', secrets.A.secret, secrets.A.salt)
                  setToast(result.ok ? 'Seat A secret revealed' : result.message)
                }}
              />
              <PlayerSeatPanel
                seat="B"
                viewerSeat={room.viewerSeat}
                player={playerB}
                secret={room.state.secrets.B}
                editable={roomData.status === 'lobby'}
                onNameChange={(value) => room.setPlayerName('B', value)}
                onConnectionToggle={(connected) => room.setConnectionState('B', connected)}
                secretDraft={secrets.B}
                onSecretDraftChange={(next) => setSecrets((previous) => ({ ...previous, B: next }))}
                onCommitSecret={async () => {
                  const result = await room.commitSecret('B', secrets.B.secret)
                  setToast(result.ok ? 'Seat B secret committed' : result.message)
                }}
                onReveal={async () => {
                  const result = await room.revealSecret('B', secrets.B.secret, secrets.B.salt)
                  setToast(result.ok ? 'Seat B secret revealed' : result.message)
                }}
              />
            </CardContent>
          </Card>

          <Card className="border-border/70 bg-card/75">
            <CardHeader>
              <CardTitle className="text-lg">Game Controls</CardTitle>
              <CardDescription>Lobby setup, active-turn input, and end-of-game rematch/reset actions.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-end">
                <div className="grid gap-2">
                  <Label>Digit length</Label>
                  <DigitLengthSelect value={digitLength} onValueChange={room.setDigitLength} disabled={roomData.status !== 'lobby'} />
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="outline">Status: {roomData.status}</Badge>
                  {roomData.currentTurnSeat ? <Badge variant="outline">Turn: Seat {roomData.currentTurnSeat}</Badge> : null}
                  {roomData.winnerSeat ? <Badge variant="secondary">Winner: Seat {roomData.winnerSeat}</Badge> : null}
                </div>
              </div>

              {roomData.status === 'lobby' ? (
                <div className="space-y-3 rounded-2xl border border-border/70 bg-background/60 p-4">
                  <p className="text-sm text-muted-foreground">
                    Both players enter a name and commit a secret. Any player can change digit length before start.
                  </p>
                  <Button onClick={() => {
                    const result = room.startGame()
                    setToast(result.ok ? 'Game started' : result.message)
                  }} className="rounded-full">
                    Start game
                  </Button>
                </div>
              ) : null}

              {roomData.status === 'active' ? (
                <div className="rounded-2xl border border-border/70 bg-background/70 p-4 text-sm text-muted-foreground">
                  Guessing and incoming guesses are shown in separate cards below for clearer turn flow.
                </div>
              ) : null}

              {roomData.status === 'finished' ? (
                <div className="space-y-4 rounded-2xl border border-border/70 bg-background/70 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary" className="rounded-full">Seat {roomData.winnerSeat} wins</Badge>
                    <Badge variant="outline">Integrity: {roomData.integrityStatus ?? 'pending'}</Badge>
                  </div>
                  <IntegritySummary integrity={room.integrityCheck} />
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={room.startAgain} className="rounded-full">
                      <RefreshCw className="size-4" />
                      Start again
                    </Button>
                    <Button onClick={room.resetRoom} variant="outline" className="rounded-full">
                      Reset room
                    </Button>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {roomData.status === 'active' ? (
            <Card className="border-border/70 bg-card/75">
              <CardHeader>
                <CardTitle className="text-lg">Your Guessing</CardTitle>
                <CardDescription>
                  Only your outgoing guess action lives here. Incoming guesses are separated into the next card.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={viewerCanGuess ? 'secondary' : 'outline'}>
                    {viewerCanGuess ? 'Your turn to guess' : 'Not your attack turn'}
                  </Badge>
                  {viewerPlayer ? <span className="text-xs text-muted-foreground">Viewing as {viewerPlayer.displayName || `Seat ${room.viewerSeat}`}</span> : null}
                </div>

                <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                  <div className="grid gap-2">
                    <Label htmlFor="room-guess">Guess ({digitLength} digits)</Label>
                    <Input
                      id="room-guess"
                      value={guessInput}
                      onChange={(event) => setGuessInput(event.target.value.replace(/\D/g, '').slice(0, digitLength))}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          submitGuess()
                        }
                      }}
                      inputMode="numeric"
                      disabled={!viewerCanGuess}
                      className="h-11 rounded-xl tracking-[0.25em] tabular-nums"
                      placeholder={'•'.repeat(digitLength)}
                    />
                  </div>
                  <Button onClick={submitGuess} disabled={!viewerCanGuess} className="h-11 rounded-xl px-5">
                    Submit guess
                  </Button>
                </div>

                {pendingOutgoingGuess ? (
                  <div className="rounded-xl border border-border/70 bg-background/60 p-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        Your guess #{pendingOutgoingGuess.turnIndex}:{' '}
                        <span className="font-medium tracking-[0.2em] tabular-nums">{pendingOutgoingGuess.guess}</span>
                      </span>
                      <Badge variant="outline">Waiting for Seat {pendingOutgoingGuess.defenderSeat}</Badge>
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ) : null}

          {roomData.status === 'active' ? (
            <Card className="border-border/70 bg-card/75">
              <CardHeader>
                <CardTitle className="text-lg">Guessed By Other</CardTitle>
                <CardDescription>
                  Defender view for incoming guesses. A/B is auto-calculated from your committed secret on this device.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {pendingIncomingGuess ? (
                  <div className="space-y-3 rounded-xl border border-border/70 bg-background/70 p-4 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium">
                        Seat {pendingIncomingGuess.attackerSeat} guessed{' '}
                        <span className="tracking-[0.2em] tabular-nums">{pendingIncomingGuess.guess}</span>
                      </p>
                      <Badge variant="secondary">Incoming guess</Badge>
                    </div>

                    {previewIncomingScore ? (
                      <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/60 p-3 text-sm text-emerald-900">
                        Auto-resolving with your secret: <span className="font-medium tabular-nums">{formatScore(previewIncomingScore)}</span>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-amber-300/70 bg-amber-50/70 p-3 text-sm text-amber-950">
                        Enter your secret in your seat panel to let the system auto-resolve this incoming guess.
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                    No incoming guess is waiting for your response.
                  </div>
                )}
              </CardContent>
            </Card>
          ) : null}
        </div>

        <div className="space-y-4">
          <Card className="border-border/70 bg-card/75">
            <CardHeader className="gap-1">
              <CardTitle className="text-lg">Move History</CardTitle>
              <CardDescription>Shared timeline for both players. New rows animate into view.</CardDescription>
            </CardHeader>
            <CardContent>
              {room.state.moves.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                  No moves yet. Start a game and submit the first guess.
                </div>
              ) : (
                <HistoryTable
                  rows={[...room.state.moves].reverse() as Array<MoveRecord & { id: string }>}
                  viewerSeat={room.viewerSeat}
                />
              )}
            </CardContent>
          </Card>

          <Card className="border-border/70 bg-card/75">
            <CardHeader className="gap-1">
              <CardTitle className="text-base">Room Signals</CardTitle>
              <CardDescription>Quick visibility for debugging the multiplayer flow before Firebase wiring.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <SignalRow label="Viewer seat" value={`Seat ${room.viewerSeat}`} />
              <SignalRow label="Status" value={roomData.status} />
              <SignalRow label="Turn" value={roomData.currentTurnSeat ? `Seat ${roomData.currentTurnSeat}` : '—'} />
              <SignalRow label="Rematch version" value={String(roomData.rematchVersion)} />
              <SignalRow label="Pending move" value={room.pendingMove ? `#${room.pendingMove.turnIndex}` : 'None'} />
            </CardContent>
          </Card>
        </div>
      </div>

      {toast ? (
        <div className="fixed right-4 bottom-4 z-40 rounded-full border border-border bg-background/90 px-4 py-2 text-sm shadow-lg backdrop-blur motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2">
          {toast}
        </div>
      ) : null}
    </section>
  )
}

function ModeCard(props: {
  icon: React.ReactNode
  title: string
  description: string
  action: React.ReactNode
  footer?: string
}) {
  return (
    <Card className="group relative overflow-hidden border-border/70 bg-card/75 backdrop-blur transition-transform duration-300 motion-safe:hover:-translate-y-0.5">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-foreground/[0.03] to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      <CardHeader className="gap-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">{props.icon}<span>{props.title}</span></div>
        <CardDescription className="leading-6">{props.description}</CardDescription>
      </CardHeader>
      <CardFooter className="flex-col items-stretch gap-2">
        {props.action}
        {props.footer ? <p className="text-xs text-muted-foreground">{props.footer}</p> : null}
      </CardFooter>
    </Card>
  )
}

export function DigitLengthSelect(props: {
  value: DigitLength
  onValueChange: (digitLength: DigitLength) => void
  disabled?: boolean
}) {
  return (
    <Select
      value={String(props.value)}
      onValueChange={(value) => props.onValueChange(Number(value) as DigitLength)}
      disabled={props.disabled}
    >
      <SelectTrigger className="min-w-28 rounded-xl">
        <SelectValue placeholder="Select length" />
      </SelectTrigger>
      <SelectContent>
        {DIGIT_LENGTH_OPTIONS.map((digitLength) => (
          <SelectItem key={digitLength} value={String(digitLength)}>
            {digitLength} digits
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function Stat(props: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border/70 bg-card/70 p-3">
      <div className="mb-1 flex items-center gap-1 text-[11px] tracking-[0.12em] uppercase text-muted-foreground">
        {props.icon}
        <span>{props.label}</span>
      </div>
      <div className="font-medium tabular-nums">{props.value}</div>
    </div>
  )
}

export function HistoryTable(props: {
  rows: Array<MoveRecord & { id: string }>
  viewerSeat?: PlayerSeat
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border/70">
      <div className="grid grid-cols-[72px_1fr_148px_88px] border-b bg-muted/40 px-3 py-2 text-xs tracking-[0.12em] uppercase text-muted-foreground">
        <div>Turn</div>
        <div>Guess</div>
        <div>Seat</div>
        <div>Result</div>
      </div>
      <div className="max-h-[28rem] overflow-auto">
        {props.rows.map((row, index) => {
          const bulls = typeof row.bulls === 'number' ? row.bulls : null
          const cows = typeof row.cows === 'number' ? row.cows : null
          return (
            <div
              key={row.id}
              className={cn(
                'grid grid-cols-[72px_1fr_148px_88px] items-center border-b border-border/60 px-3 py-2 text-sm last:border-b-0 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1',
                props.viewerSeat && row.attackerSeat === props.viewerSeat ? 'bg-emerald-500/[0.02]' : null,
                props.viewerSeat && row.attackerSeat !== props.viewerSeat ? 'bg-amber-500/[0.02]' : null,
              )}
              style={{ animationDelay: `${Math.min(index * 35, 180)}ms` }}
            >
              <div className="tabular-nums text-muted-foreground">#{row.turnIndex}</div>
              <div className="font-medium tracking-[0.24em] tabular-nums">{row.guess}</div>
              <div>
                {'attackerSeat' in row ? (
                  <div className="space-y-1">
                    <Badge
                      variant={props.viewerSeat && row.attackerSeat === props.viewerSeat ? 'secondary' : 'outline'}
                      className="rounded-full text-[11px]"
                    >
                      {props.viewerSeat ? (row.attackerSeat === props.viewerSeat ? 'Your guess' : 'Other guess') : `${row.attackerSeat} -> ${row.defenderSeat}`}
                    </Badge>
                    {props.viewerSeat ? (
                      <div className="text-[11px] text-muted-foreground">
                        {row.attackerSeat}{' -> '}{row.defenderSeat}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <Badge variant="outline" className="rounded-full text-[11px]">Solo</Badge>
                )}
              </div>
              <div className="tabular-nums text-right font-medium">
                {bulls === null || cows === null ? (
                  <span className="text-muted-foreground">pending</span>
                ) : (
                  `${bulls}A${cows}B`
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function PlayerSeatPanel(props: {
  seat: PlayerSeat
  viewerSeat: PlayerSeat
  player: {
    displayName: string
    isConnected: boolean
    provider: 'anonymous' | 'google'
    secretCommittedAt?: unknown
    secretRevealedAt?: unknown
  } | undefined
  secret: {
    commitHash: string
    revealedSecret?: string
    salt?: string
  } | undefined
  editable: boolean
  onNameChange: (name: string) => void
  onConnectionToggle: (connected: boolean) => void
  secretDraft: { secret: string; salt: string }
  onSecretDraftChange: (next: { secret: string; salt: string }) => void
  onCommitSecret: () => Promise<void>
  onReveal: () => Promise<void>
}) {
  const isViewer = props.viewerSeat === props.seat

  return (
    <div className={cn('rounded-2xl border p-4', isViewer ? 'border-foreground/20 bg-background/75' : 'border-border/70 bg-background/50')}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge variant={isViewer ? 'secondary' : 'outline'} className="rounded-full">Seat {props.seat}</Badge>
          <Badge variant="outline" className="rounded-full">
            {props.player?.isConnected ? 'online' : 'away'}
          </Badge>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 rounded-full text-xs"
          onClick={() => props.onConnectionToggle(!(props.player?.isConnected ?? true))}
        >
          Toggle presence
        </Button>
      </div>

      <div className="grid gap-2">
        <Label htmlFor={`seat-${props.seat}-name`}>Player name</Label>
        <Input
          id={`seat-${props.seat}-name`}
          value={props.player?.displayName ?? ''}
          onChange={(event) => props.onNameChange(event.target.value.slice(0, 20))}
          disabled={!props.editable}
          placeholder={`Seat ${props.seat}`}
        />
        <div className="flex flex-wrap gap-1 text-xs text-muted-foreground">
          <Badge variant="outline" className="rounded-full text-[11px]">{props.player?.provider ?? 'anonymous'}</Badge>
          {props.player?.secretCommittedAt ? <Badge variant="outline" className="rounded-full text-[11px]">committed</Badge> : null}
          {props.player?.secretRevealedAt ? <Badge variant="secondary" className="rounded-full text-[11px]">revealed</Badge> : null}
        </div>
      </div>

      <Separator className="my-4" />

      <div className="grid gap-2">
        <Label htmlFor={`seat-${props.seat}-secret`}>Secret (hidden in real multiplayer)</Label>
        <Input
          id={`seat-${props.seat}-secret`}
          type="password"
          inputMode="numeric"
          value={props.secretDraft.secret}
          onChange={(event) => props.onSecretDraftChange({ ...props.secretDraft, secret: event.target.value.replace(/\D/g, '') })}
          placeholder="Commit secret"
          disabled={!props.editable && !props.secret?.commitHash}
        />
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="outline" className="rounded-full" onClick={() => void props.onCommitSecret()}>
            Commit
          </Button>
          <Input
            value={props.secretDraft.salt}
            onChange={(event) => props.onSecretDraftChange({ ...props.secretDraft, salt: event.target.value.trim() })}
            placeholder="Salt (auto-filled after commit)"
            className="h-8 text-xs"
          />
        </div>
        {props.secret?.commitHash ? (
          <div className="rounded-lg border border-border/70 bg-card/70 p-2 text-xs break-all text-muted-foreground">
            Commit hash: {props.secret.commitHash.slice(0, 18)}...
          </div>
        ) : null}
        <Button type="button" size="sm" className="rounded-full" onClick={() => void props.onReveal()}>
          Reveal for integrity check
        </Button>
      </div>
    </div>
  )
}

export function IntegritySummary(props: { integrity: IntegrityCheckResult }) {
  if (props.integrity.status === 'incomplete') {
    return (
      <div className="rounded-xl border border-border/70 bg-card/60 p-3 text-sm text-muted-foreground">
        Reveal both secrets to verify all reported A/B results against the original commits.
      </div>
    )
  }

  if (props.integrity.status === 'verified') {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 text-sm text-emerald-900">
        <div className="flex items-center gap-2">
          <Check className="size-4" />
          Commit-reveal integrity check passed.
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50/90 p-3 text-sm text-amber-950">
      <p className="font-medium">Integrity warning detected</p>
      <ul className="list-disc pl-5">
        {props.integrity.violations.map((violation) => (
          <li key={violation}>{violation}</li>
        ))}
      </ul>
    </div>
  )
}

function SignalRow(props: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-background/60 px-3 py-2">
      <span>{props.label}</span>
      <span className="font-medium text-foreground tabular-nums">{props.value}</span>
    </div>
  )
}
