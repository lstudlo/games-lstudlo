import { Link } from '@tanstack/react-router'
import {
  ArrowLeft,
  Copy,
  RefreshCw,
  ShieldCheck,
  Swords,
  Trophy,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useFirebaseRoom } from './firebase-multiplayer'
import { DigitLengthSelect, HistoryTable, IntegritySummary } from './pages'
import { formatScore, scoreGuess, validateDigits } from './core'

function firebaseLocalSecretKey(roomId: string, seat: 'A' | 'B') {
  return `games-lstudlo:1a2b:firebase-local-secret:${roomId}:${seat}`
}

function readFirebaseLocalSecret(roomId: string, seat: 'A' | 'B') {
  if (typeof window === 'undefined') return ''
  try {
    return window.localStorage.getItem(firebaseLocalSecretKey(roomId, seat)) ?? ''
  } catch {
    return ''
  }
}

function writeFirebaseLocalSecret(roomId: string, seat: 'A' | 'B', secret: string) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(firebaseLocalSecretKey(roomId, seat), secret)
  } catch {
    // Best-effort cache only.
  }
}

export function OneA2BFirebaseRoomPage(props: { roomId: string }) {
  const room = useFirebaseRoom(props.roomId)
  const [playerName, setPlayerName] = useState('')
  const [isPlayerNameDirty, setIsPlayerNameDirty] = useState(false)
  const [secretInput, setSecretInput] = useState('')
  const [guessInput, setGuessInput] = useState('')
  const [resolveSecretInput, setResolveSecretInput] = useState('')
  const [revealSecret, setRevealSecret] = useState('')
  const [revealSalt, setRevealSalt] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [autoResolvingMoveId, setAutoResolvingMoveId] = useState<string | null>(null)
  const autoResolvePendingMoveRef = useRef<string | null>(null)
  const roomDoc = room.state.room

  useEffect(() => {
    if (!room.viewerSeat) return
    const player = room.state.players[room.viewerSeat]
    if (!isPlayerNameDirty && player?.displayName && player.displayName !== playerName) {
      setPlayerName(player.displayName)
    }
    const salt = room.state.secrets[room.viewerSeat]?.salt
    if (salt && !revealSalt) {
      setRevealSalt(salt)
    }
  }, [isPlayerNameDirty, playerName, revealSalt, room.state.players, room.state.secrets, room.viewerSeat])

  useEffect(() => {
    setIsPlayerNameDirty(false)
  }, [room.viewerSeat])

  useEffect(() => {
    if (!room.viewerSeat) {
      setResolveSecretInput('')
      return
    }
    setResolveSecretInput(readFirebaseLocalSecret(props.roomId, room.viewerSeat))
  }, [props.roomId, room.viewerSeat])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 2200)
    return () => window.clearTimeout(timer)
  }, [notice])

  const viewerPlayer = room.viewerSeat ? room.state.players[room.viewerSeat] : undefined
  const canGuess = Boolean(roomDoc && room.viewerSeat && roomDoc.status === 'active' && roomDoc.currentTurnSeat === room.viewerSeat && !room.pendingMove)
  const canResolve = Boolean(room.pendingMove && room.viewerSeat && room.pendingMove.defenderSeat === room.viewerSeat)
  const pendingIncomingGuess = room.pendingMove && room.viewerSeat && room.pendingMove.defenderSeat === room.viewerSeat
    ? room.pendingMove
    : null
  const pendingOutgoingGuess = room.pendingMove && room.viewerSeat && room.pendingMove.attackerSeat === room.viewerSeat
    ? room.pendingMove
    : null
  const normalizedResolveSecret = resolveSecretInput.trim()
  const resolveSecretValidation = roomDoc ? validateDigits(normalizedResolveSecret, roomDoc.settings.digitLength) : null
  const incomingScorePreview = pendingIncomingGuess && roomDoc && resolveSecretValidation?.ok
    ? scoreGuess(normalizedResolveSecret, pendingIncomingGuess.guess)
    : null

  const latestResolved = useMemo(() => {
    return [...room.state.moves].reverse().find((move) => move.status === 'resolved') ?? null
  }, [room.state.moves])

  const resolveIncomingGuessFromSecret = async (rawSecret: string) => {
    if (!roomDoc || !pendingIncomingGuess || !room.viewerSeat) {
      setNotice('No incoming guess to resolve.')
      return false
    }

    const secret = rawSecret.trim()
    const validation = validateDigits(secret, roomDoc.settings.digitLength)
    if (!validation.ok) {
      setNotice(validation.message)
      return false
    }

    const score = scoreGuess(secret, pendingIncomingGuess.guess)
    const result = await room.resolvePendingMove(score.bulls, score.cows)
    if (!result.ok) {
      setNotice(result.message)
      return false
    }

    writeFirebaseLocalSecret(props.roomId, room.viewerSeat, secret)
    setResolveSecretInput(secret)
    setNotice(`Auto-resolved ${formatScore(score)}`)
    return true
  }

  useEffect(() => {
    if (!pendingIncomingGuess) {
      autoResolvePendingMoveRef.current = null
      setAutoResolvingMoveId(null)
      return
    }
    if (autoResolvePendingMoveRef.current === pendingIncomingGuess.id) return
    if (!roomDoc || !resolveSecretValidation?.ok) return

    autoResolvePendingMoveRef.current = pendingIncomingGuess.id
    setAutoResolvingMoveId(pendingIncomingGuess.id)
    void resolveIncomingGuessFromSecret(normalizedResolveSecret).then((ok) => {
      if (!ok) autoResolvePendingMoveRef.current = null
      setAutoResolvingMoveId((current) => (current === pendingIncomingGuess.id ? null : current))
    })
  }, [
    normalizedResolveSecret,
    pendingIncomingGuess,
    resolveSecretValidation,
    roomDoc,
  ])

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setNotice('Room link copied')
    } catch {
      setNotice('Copy failed')
    }
  }

  if (room.loading) {
    return (
      <section className="space-y-4">
        <Skeleton className="h-10 w-56 rounded-xl" />
        <Skeleton className="h-32 w-full rounded-2xl" />
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      </section>
    )
  }

  if (room.error || !roomDoc) {
    return (
      <section className="space-y-4">
        <p className="text-xs tracking-[0.14em] uppercase text-muted-foreground">1A2B / Multiplayer Room</p>
        <Card className="border-destructive/30 bg-card/80">
          <CardHeader>
            <CardTitle className="text-lg">Unable to open room</CardTitle>
            <CardDescription>{room.error ?? 'Room not found.'}</CardDescription>
          </CardHeader>
          <CardFooter className="flex gap-2">
            <Button onClick={() => void room.refreshSeat()} variant="outline" className="rounded-full">Retry</Button>
            <Link to="/games/1a2b">
              <Button className="rounded-full">Back to 1A2B</Button>
            </Link>
          </CardFooter>
        </Card>
      </section>
    )
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs tracking-[0.14em] uppercase text-muted-foreground">1A2B / Multiplayer (Firebase)</p>
          <h1 className="font-display text-3xl tracking-tight md:text-4xl">Room {props.roomId}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/games/1a2b">
            <Button variant="ghost" className="rounded-full"><ArrowLeft className="size-4" />Back</Button>
          </Link>
          <Button variant="outline" className="rounded-full" onClick={() => void copyLink()}>
            <Copy className="size-4" />Copy link
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-4">
          <Card className="border-border/70 bg-card/75">
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">Firebase live room</Badge>
                <Badge variant="outline">Seat {room.viewerSeat ?? '—'}</Badge>
                <Badge variant="outline">Status: {roomDoc.status}</Badge>
                {roomDoc.currentTurnSeat ? <Badge variant="outline">Turn: {roomDoc.currentTurnSeat}</Badge> : null}
              </div>
              <CardTitle className="text-lg">Lobby / Control Panel</CardTitle>
              <CardDescription>
                Anonymous auth is used silently for room actions. Google login from the hub also works.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 md:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="firebase-player-name">Your display name</Label>
                  <div className="flex gap-2">
                    <Input
                      id="firebase-player-name"
                      value={playerName}
                      onChange={(event) => {
                        setIsPlayerNameDirty(true)
                        setPlayerName(event.target.value.slice(0, 20))
                      }}
                      placeholder="Your name"
                    />
                    <Button
                      variant="outline"
                      onClick={() => {
                        void room.setPlayerName(playerName).then(() => {
                          setIsPlayerNameDirty(false)
                          setNotice('Name updated')
                        }).catch((error) => {
                          setNotice(error instanceof Error ? error.message : 'Failed to update name')
                        })
                      }}
                    >
                      Save
                    </Button>
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label>Digit length (lobby)</Label>
                  <DigitLengthSelect
                    value={roomDoc.settings.digitLength}
                    disabled={roomDoc.status !== 'lobby'}
                    onValueChange={(digitLength) => {
                      void room.setDigitLength(digitLength).then(() => setNotice('Digit length updated')).catch((error) => {
                        setNotice(error instanceof Error ? error.message : 'Failed to update settings')
                      })
                    }}
                  />
                </div>
              </div>

              <div className="grid gap-3 rounded-2xl border border-border/70 bg-background/70 p-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="secret-commit">Commit your secret</Label>
                  <Input
                    id="secret-commit"
                    type="password"
                    inputMode="numeric"
                    value={secretInput}
                    onChange={(event) => setSecretInput(event.target.value.replace(/\D/g, '').slice(0, roomDoc.settings.digitLength))}
                    placeholder={`${roomDoc.settings.digitLength} unique digits`}
                    disabled={roomDoc.status !== 'lobby'}
                  />
                  <Button
                    variant="outline"
                    className="rounded-full"
                    disabled={roomDoc.status !== 'lobby'}
                    onClick={() => {
                      void room.commitSecret(secretInput).then((result) => {
                        setNotice(result.ok ? 'Secret committed' : result.message)
                        if (result.ok && room.viewerSeat) {
                          const normalized = secretInput.trim()
                          writeFirebaseLocalSecret(props.roomId, room.viewerSeat, normalized)
                          setResolveSecretInput(normalized)
                          setRevealSalt(room.copyableSalt)
                        }
                      })
                    }}
                  >
                    <ShieldCheck className="size-4" />Commit secret
                  </Button>
                </div>
                <div className="space-y-2 text-sm text-muted-foreground">
                  <p>Players</p>
                  <div className="rounded-xl border border-border/70 bg-card/70 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span>Seat A</span>
                      <span>{room.state.players.A?.displayName ?? 'Waiting...'}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1 text-xs">
                      <Badge variant="outline">{room.state.players.A?.isConnected ? 'online' : 'away'}</Badge>
                      {room.state.players.A?.secretCommittedAt ? <Badge variant="outline">committed</Badge> : null}
                      {room.state.secrets.A?.revealedSecret ? <Badge variant="secondary">revealed</Badge> : null}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border/70 bg-card/70 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span>Seat B</span>
                      <span>{room.state.players.B?.displayName ?? 'Waiting...'}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1 text-xs">
                      <Badge variant="outline">{room.state.players.B?.isConnected ? 'online' : 'away'}</Badge>
                      {room.state.players.B?.secretCommittedAt ? <Badge variant="outline">committed</Badge> : null}
                      {room.state.secrets.B?.revealedSecret ? <Badge variant="secondary">revealed</Badge> : null}
                    </div>
                  </div>
                </div>
              </div>

              {roomDoc.status === 'lobby' ? (
                <Button className="rounded-full" onClick={() => void room.startGame().then((result) => setNotice(result.ok ? 'Game started' : result.message))}>
                  <Swords className="size-4" />Start game
                </Button>
              ) : null}
            </CardContent>
          </Card>

          <Card className="border-border/70 bg-card/75">
            <CardHeader>
              <CardTitle className="text-lg">Your Guessing</CardTitle>
              <CardDescription>
                Outgoing guess input only. Incoming guesses from the other player are handled in a separate card.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={canGuess ? 'secondary' : 'outline'}>
                  {canGuess ? 'Your turn to guess' : 'Not your attack turn'}
                </Badge>
                {viewerPlayer ? <Badge variant="outline">Viewing as {viewerPlayer.displayName || `Seat ${room.viewerSeat}`}</Badge> : null}
              </div>

              <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
                <div className="grid gap-2">
                  <Label htmlFor="firebase-guess">Guess</Label>
                  <Input
                    id="firebase-guess"
                    inputMode="numeric"
                    value={guessInput}
                    onChange={(event) => setGuessInput(event.target.value.replace(/\D/g, '').slice(0, roomDoc.settings.digitLength))}
                    placeholder={`${roomDoc.settings.digitLength} digits`}
                    disabled={!canGuess}
                    className="tracking-[0.24em] tabular-nums"
                  />
                </div>
                <Button disabled={!canGuess} onClick={() => void room.submitGuess(guessInput).then((result) => setNotice(result.ok ? 'Guess submitted' : result.message))}>
                  Submit guess
                </Button>
              </div>

              {pendingOutgoingGuess ? (
                <div className="rounded-2xl border border-border/70 bg-background/70 p-4 space-y-2">
                  <p className="text-sm">
                    Your pending guess #{pendingOutgoingGuess.turnIndex}:{' '}
                    <span className="tracking-[0.2em] tabular-nums font-medium">{pendingOutgoingGuess.guess}</span>
                  </p>
                  <Badge variant="outline">Waiting for Seat {pendingOutgoingGuess.defenderSeat} to resolve</Badge>
                </div>
              ) : null}

              <div className="grid gap-3 rounded-2xl border border-border/70 bg-background/70 p-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="reveal-secret">Reveal secret</Label>
                  <Input id="reveal-secret" type="password" inputMode="numeric" value={revealSecret} onChange={(e) => setRevealSecret(e.target.value.replace(/\D/g, ''))} placeholder="Secret" disabled={roomDoc.status !== 'finished'} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reveal-salt">Salt</Label>
                  <Input id="reveal-salt" value={revealSalt} onChange={(e) => setRevealSalt(e.target.value)} placeholder="Salt" disabled={roomDoc.status !== 'finished'} />
                </div>
                <div className="md:col-span-2 flex flex-wrap gap-2">
                  <Button variant="outline" disabled={roomDoc.status !== 'finished'} onClick={() => void room.revealSecret(revealSecret, revealSalt).then((result) => setNotice(result.ok ? 'Secret revealed' : result.message))}>
                    Reveal + verify
                  </Button>
                  {room.copyableSalt ? <Badge variant="outline">Latest salt: {room.copyableSalt.slice(0, 10)}…</Badge> : null}
                </div>
              </div>
            </CardContent>
            {roomDoc.status === 'finished' ? (
              <>
                <Separator />
                <CardFooter className="flex-col items-start gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary"><Trophy className="size-3.5" />Winner: Seat {roomDoc.winnerSeat}</Badge>
                    <Badge variant="outline">Integrity: {roomDoc.integrityStatus ?? 'pending'}</Badge>
                    {latestResolved?.bulls !== undefined && latestResolved?.cows !== undefined ? (
                      <Badge variant="outline">Last: {formatScore({ bulls: latestResolved.bulls, cows: latestResolved.cows })}</Badge>
                    ) : null}
                  </div>
                  <IntegritySummary integrity={room.integrityCheck} />
                  <Button className="rounded-full" onClick={() => void room.startAgain().then((result) => setNotice(result.ok ? 'Lobby reset for rematch' : result.message))}>
                    <RefreshCw className="size-4" />Start again
                  </Button>
                </CardFooter>
              </>
            ) : null}
          </Card>

          <Card className="border-border/70 bg-card/75">
            <CardHeader>
              <CardTitle className="text-lg">Guessed By Other</CardTitle>
              <CardDescription>
                Incoming guesses are separated here. The defender result is computed automatically from your secret on this device.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {pendingIncomingGuess ? (
                <div className="space-y-3 rounded-2xl border border-border/70 bg-background/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm">
                      Seat {pendingIncomingGuess.attackerSeat} guessed{' '}
                      <span className="tracking-[0.2em] tabular-nums font-medium">{pendingIncomingGuess.guess}</span>
                    </p>
                    <Badge variant="secondary">Incoming guess</Badge>
                  </div>

                  {incomingScorePreview ? (
                    <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/70 p-3 text-sm text-emerald-950">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          Computed result: <span className="font-medium tabular-nums">{formatScore(incomingScorePreview)}</span>
                        </span>
                        <Badge variant={autoResolvingMoveId === pendingIncomingGuess.id ? 'secondary' : 'outline'}>
                          {autoResolvingMoveId === pendingIncomingGuess.id ? 'Auto-resolving...' : 'Ready to auto-resolve'}
                        </Badge>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3 rounded-xl border border-amber-300/70 bg-amber-50/80 p-3">
                      <p className="text-sm text-amber-950">
                        This device does not have your committed secret cached yet. Enter your committed secret once and the system will compute A/B automatically.
                      </p>
                      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                        <div className="grid gap-2">
                          <Label htmlFor="resolve-secret">Your secret</Label>
                          <Input
                            id="resolve-secret"
                            type="password"
                            inputMode="numeric"
                            value={resolveSecretInput}
                            onChange={(event) => setResolveSecretInput(event.target.value.replace(/\D/g, '').slice(0, roomDoc.settings.digitLength))}
                            placeholder={`${roomDoc.settings.digitLength} digits`}
                            disabled={!canResolve}
                          />
                        </div>
                        <Button
                          disabled={!canResolve}
                          onClick={() => {
                            if (autoResolvePendingMoveRef.current === pendingIncomingGuess.id) return
                            autoResolvePendingMoveRef.current = pendingIncomingGuess.id
                            setAutoResolvingMoveId(pendingIncomingGuess.id)
                            void resolveIncomingGuessFromSecret(resolveSecretInput).then((ok) => {
                              if (!ok) autoResolvePendingMoveRef.current = null
                              setAutoResolvingMoveId((current) => (current === pendingIncomingGuess.id ? null : current))
                            })
                          }}
                        >
                          Resolve from secret
                        </Button>
                      </div>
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
        </div>

        <Card className="border-border/70 bg-card/75">
          <CardHeader>
            <CardTitle className="text-lg">Guess History</CardTitle>
            <CardDescription>Shared room timeline, synced from Firestore and labeled from your perspective.</CardDescription>
          </CardHeader>
          <CardContent>
            {room.state.moves.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No moves yet.
              </div>
            ) : (
              <HistoryTable rows={[...room.state.moves].reverse()} viewerSeat={room.viewerSeat ?? undefined} />
            )}
          </CardContent>
          {viewerPlayer ? (
            <>
              <Separator />
              <CardFooter className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                <Badge variant="outline">You: {viewerPlayer.displayName}</Badge>
                <Badge variant="outline">Provider: {viewerPlayer.provider}</Badge>
                <Badge variant="outline">Seat: {room.viewerSeat}</Badge>
              </CardFooter>
            </>
          ) : null}
        </Card>
      </div>

      {notice ? (
        <div className="fixed right-4 bottom-4 z-40 rounded-full border border-border bg-background/95 px-4 py-2 text-sm shadow-lg backdrop-blur">
          {notice}
        </div>
      ) : null}

      {room.error ? (
        <div className="rounded-2xl border border-amber-300 bg-amber-50/90 p-3 text-sm text-amber-950">
          {room.error}
        </div>
      ) : null}
    </section>
  )
}
