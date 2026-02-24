# Project Architecture Summary

## Project

- Name: `games-lstudlo`
- Goal: lightweight web games collection built with web technologies and React
- Current first game: `1A2B` (Bulls and Cows)
- Supported modes:
  - `vs computer`
  - `vs player` (shareable room URL, Firebase-backed when configured)

## Implementation Status (Completed Phases)

The project was implemented in 5 phases with one commit per phase and merged into `main`.

### Phase commits

1. `42bb1de` `feat(router): set up tanstack router game hub`
2. `c8b4bc0` `feat(ui): add tailwind and shadcn foundation`
3. `6057b40` `feat(firebase): add auth and firestore scaffolding`
4. `ca5ee33` `feat(1a2b): build polished solo and room UI`
5. `cc9c030` `feat(multiplayer): wire 1a2b rooms to firebase`

## Tech Stack

### Core app

- Vite
- React 19
- TypeScript
- TanStack Router (file-based routing)

### UI system

- Tailwind CSS v4
- shadcn/ui components
- Radix UI primitives (through shadcn)
- lucide-react icons

### Backend / realtime

- Firebase Web SDK (modular)
- Firebase Auth
  - Anonymous sign-in (silent, multiplayer-triggered)
  - Google popup sign-in (optional)
- Firestore

## High-Level Architecture

The app is a client-side React SPA with route-based pages. The `1A2B` feature is implemented as a self-contained frontend module under `src/features/games/1a2b/`.

The multiplayer room route supports two execution modes:

1. Firebase mode (default when `VITE_FIREBASE_*` is configured)
2. Local demo mode fallback (no Firebase config present)

This split allows UI development and local interaction without backend setup while preserving the real multiplayer implementation.

## Routing Architecture (TanStack Router)

### Route tree

- `/` landing page (game catalog)
- `/games/1a2b` 1A2B hub page (mode selection, room create/join, auth preview)
- `/games/1a2b/computer` solo game page
- `/games/1a2b/room/$roomId` multiplayer room page (Firebase-backed or local fallback)
- `/games/1a2b/room/$roomId/result` reserved result route (future expansion)

### Key route files

- `src/routes/__root.tsx`
- `src/routes/index.tsx`
- `src/routes/games/1a2b/index.tsx`
- `src/routes/games/1a2b/computer.tsx`
- `src/routes/games/1a2b/room/$roomId.tsx`
- `src/routes/games/1a2b/room/$roomId.result.tsx`

## Feature Module Layout (1A2B)

The 1A2B implementation is split by responsibility.

### `src/features/games/1a2b/core.ts`

Pure game and utility logic.

Responsibilities:
- digit length constants (`3`, `4`, `5`)
- room ID generation
- digit validation (unique digits, numeric-only, exact length)
- bulls/cows scoring
- random secret generation (leading zero allowed)
- `SHA-256` hash utility for commit-reveal
- salt generation
- elapsed time formatting
- room URL / room ID parsing

### `src/features/games/1a2b/domain/types.ts`

Shared domain types for solo and multiplayer.

Includes:
- `DigitLength`, `PlayerSeat`
- `GameSettings`
- `SoloGameState`
- `RoomState`
- `MoveRecord`
- `IntegrityCheckResult`
- Firestore-shaped room/player/secret docs
- `DEFAULT_1A2B_SETTINGS`

### `src/features/games/1a2b/local-prefs.ts`

Browser local storage for user preferences and room draft handoff.

Responsibilities:
- persist player name and preferred digit length
- persist host draft data before room creation navigation
- read draft when room loads (used by local demo mode)

### `src/features/games/1a2b/local-room.ts`

Local interactive multiplayer room state machine (fallback/demo mode).

Responsibilities:
- local room state persistence in localStorage
- lobby state, commits, moves, turn alternation, finish state
- commit-reveal integrity check (client-side)
- rematch reset behavior
- mock presence toggles

This is used only when Firebase is not configured.

### `src/features/games/1a2b/pages.tsx`

Main UI pages and shared 1A2B UI components.

Contains:
- `OneA2BHubPage`
- `OneA2BSoloPage`
- `OneA2BDemoRoomPage` (local demo room)
- shared UI pieces reused by Firebase room page:
  - `DigitLengthSelect`
  - `HistoryTable`
  - `IntegritySummary`

Also includes:
- solo game hook / state handling
- Firebase auth preview UI on the hub page
- room creation flow with Firebase-first + local fallback behavior

### `src/features/games/1a2b/firebase-multiplayer.ts`

Real Firebase multiplayer service + React hook.

Responsibilities:
- create room in Firestore (`createFirebaseRoom`)
- join room transaction with seat assignment (`A` or `B`)
- live subscriptions for room, players, secrets, and moves
- lobby actions (name, digit length, secret commit, start game)
- active game actions (submit guess, resolve A/B)
- finish actions (reveal secret, rematch reset)
- best-effort presence heartbeat updates
- client-side integrity verification from revealed secrets

### `src/features/games/1a2b/firebase-room-page.tsx`

Firebase-backed room UI page.

Responsibilities:
- render live Firestore room state
- expose room actions through `useFirebaseRoom`
- handle error/loading states
- preserve the same gameplay contract as the demo room

### `src/features/games/1a2b/room-entry.tsx`

Runtime mode switch for room page.

Behavior:
- if Firebase config exists, render `OneA2BFirebaseRoomPage`
- otherwise render `OneA2BDemoRoomPage`

## UI / Design System Architecture

### Global styles

- `src/index.css` contains Tailwind imports, shadcn CSS variables, and project theme tuning.
- Typography uses a serif display + sans body pairing for a minimal/elegant direction.
- Background uses subtle gradients and texture-like layering.

### Root layout shell

- `src/routes/__root.tsx` provides top navigation and app shell container.
- `TooltipProvider` is wired globally for shadcn tooltip usage.

### shadcn/ui components added

- `button`
- `card`
- `input`
- `label`
- `select`
- `dialog`
- `badge`
- `tabs`
- `tooltip`
- `separator`
- `skeleton`

## Game Rules and UX Contracts (Implemented)

### 1A2B rules

- digit lengths supported: `3`, `4`, `5`
- digits must be unique
- leading zero is allowed
- win condition: `bulls === digitLength`

### Solo mode features

- fully playable board
- keyboard input (`digits`, `Backspace`, `Enter`)
- guess history list
- validation feedback
- timer / attempts display
- reset game
- reveal answer toggle
- digit length selector

### Multiplayer UI features

- shareable room URL
- copy link action
- lobby controls
- guess history
- alternating turns
- commit-reveal UI
- integrity result display
- start again (rematch)
- loading skeletons
- presence indicators
- leave room dialog (demo mode)

## Firebase Architecture

## Firebase client modules

### `src/lib/firebase/client.ts`

Provides lazy Firebase initialization and emulator support.

Responsibilities:
- reads `VITE_FIREBASE_*` env values
- detects whether Firebase is configured
- creates app/auth/firestore instances lazily
- optional emulator connection (`VITE_FIREBASE_USE_EMULATORS=true`)

### `src/lib/firebase/auth.ts`

Auth helpers used by the 1A2B feature.

Responsibilities:
- `ensureAnonymousAuth()` (silent guest auth)
- `signInWithGoogle()` popup auth
- auth state subscription
- provider label inference (`anonymous` / `google`)

### `src/lib/firebase/firestore.ts`

Firestore reference helpers and wrappers.

Responsibilities:
- collection/document ref helpers for room subcollections
- ordered moves query
- transaction wrapper helper
- server timestamp alias

## Firestore data model

Root collection:
- `rooms/{roomId}`

Subcollections:
- `rooms/{roomId}/players/{seat}` where seat is `A` or `B`
- `rooms/{roomId}/secrets/{seat}` where seat is `A` or `B`
- `rooms/{roomId}/moves/{moveId}`

### Room document (`rooms/{roomId}`)

Main fields used in app:
- `gameKey`
- `status` (`lobby`, `active`, `finished`, `abandoned`)
- `createdAt`, `updatedAt`, `lastActivityAt`
- `createdByUid`
- `hostSeat` (`A`)
- `settings` (`digitLength`, unique digit flags)
- `currentTurnSeat`
- `winnerSeat`
- `integrityStatus`
- `rematchVersion`

### Player document (`players/{seat}`)

Main fields used in app:
- `uid`
- `displayName`
- `provider`
- `photoURL`
- `joinedAt`
- `isConnected`
- `lastSeenAt`
- `isReadyInLobby`
- `secretCommittedAt`
- `secretRevealedAt`

### Secret document (`secrets/{seat}`)

Main fields used in app:
- `commitHash`
- `salt`
- `revealedSecret`
- `revealedAt`

Note: storing `salt` prior to reveal is acceptable for this MVP because the secret itself is still hidden. Full anti-cheat hardening is out of scope without server logic.

### Move document (`moves/{moveId}`)

Main fields used in app:
- `rematchVersion`
- `turnIndex`
- `attackerSeat`
- `defenderSeat`
- `guess`
- `bulls`
- `cows`
- `status` (`pending_result`, `resolved`)
- `createdAt`
- `resolvedAt`

## Multiplayer Flow (Firebase Mode)

### Create room (hub page)

1. User clicks `Create Room URL`
2. If Firebase is configured:
   - silent anonymous auth is ensured (unless already signed in, including Google)
   - Firestore room + seat A player doc created transactionally
3. Navigate to `/games/1a2b/room/$roomId`

If Firebase is not configured, local draft is still stored and room opens in demo mode.

### Join room

1. Room route loads
2. `useFirebaseRoom` calls `joinRoomIfNeeded(roomId)`
3. User is assigned to existing seat if already in room, else first available seat
4. If both seats occupied by other users, room returns `Room is full`

### Lobby actions

- set/update display name
- both players can edit digit length while room status is `lobby` (last write wins)
- commit secret hash + salt
- start game only after both players and both commits exist

### Active game actions

- current attacker submits guess
- defender resolves guess with `A/B`
- room turn flips to defender if no win
- room transitions to `finished` on win

### Finish / integrity / rematch

- players reveal secret + salt
- client verifies hash and move consistency
- integrity status shown in UI
- `startAgain()` clears moves/secrets and increments `rematchVersion`

## Security Rules and Config Files

### Files

- `firebase.json`
- `firestore.rules`
- `firestore.indexes.json`
- `.env.example`

### `firestore.rules` intent

Current rules are a baseline MVP policy enforcing:
- authenticated writes only
- participant-only reads for room internals
- seat-bound secret writes
- room updates restricted so settings cannot be changed after leaving lobby

Limitations:
- Firestore rules do not fully enforce gameplay correctness (turn order, score correctness, anti-cheat).
- The app uses client-side integrity verification for the MVP.

## Build and Dev Notes

### Commands

- Install: `pnpm install`
- Dev server: `pnpm dev`
- Build: `pnpm build`

### TanStack Router generated file

- Route tree is generated to `src/routeTree.gen.ts` and is gitignored.
- `pnpm exec vite build` can be used to generate route tree before `tsc` on fresh clones if needed.

## Environment Configuration

Copy `.env.example` to `.env.local` and fill in:
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_MEASUREMENT_ID` (optional)

Optional emulator flags:
- `VITE_FIREBASE_USE_EMULATORS=true`
- `VITE_FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`
- `VITE_FIREBASE_FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`

## Fallback Behavior (Important)

The multiplayer room route intentionally supports a local fallback when Firebase is not configured.

This means:
- the app remains demo-able without backend setup
- UI and flows can be iterated without Firebase credentials
- the same room URL route still works, but state is local-only in the browser

## Known Limitations (MVP)

- Firestore rules are baseline and not server-authoritative for gameplay correctness
- Commit-reveal is client-verified only
- Presence is best-effort heartbeat, not robust RTDB presence
- No chat, spectators, matchmaking, or leaderboard
- No Cloud Functions for authoritative scoring or conflict resolution
- Firebase room page and local demo room page share similar UX but not identical controls/layout details

## Recommended Next Improvements

1. Add Firebase Emulator + rules tests for room lifecycle and seat permissions.
2. Harden Firestore rules for stricter field-level updates.
3. Add a shared room UI component layer to reduce duplication between demo and Firebase room pages.
4. Add optimistic UI status and retry handling for flaky network conditions.
5. Add server-authoritative validation (Cloud Functions) if competitive integrity becomes important.

## Important File Index (Quick Handoff)

### App shell and routes
- `src/router.tsx`
- `src/routes/__root.tsx`
- `src/routes/index.tsx`
- `src/routes/games/1a2b/index.tsx`
- `src/routes/games/1a2b/computer.tsx`
- `src/routes/games/1a2b/room/$roomId.tsx`

### 1A2B feature
- `src/features/games/1a2b/core.ts`
- `src/features/games/1a2b/domain/types.ts`
- `src/features/games/1a2b/pages.tsx`
- `src/features/games/1a2b/local-prefs.ts`
- `src/features/games/1a2b/local-room.ts`
- `src/features/games/1a2b/firebase-multiplayer.ts`
- `src/features/games/1a2b/firebase-room-page.tsx`
- `src/features/games/1a2b/room-entry.tsx`

### Firebase infrastructure
- `src/lib/firebase/client.ts`
- `src/lib/firebase/auth.ts`
- `src/lib/firebase/firestore.ts`
- `firestore.rules`
- `firestore.indexes.json`
- `firebase.json`
- `.env.example`

