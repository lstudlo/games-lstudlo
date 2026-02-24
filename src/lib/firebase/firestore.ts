import {
  collection,
  doc,
  runTransaction,
  serverTimestamp,
  type Firestore,
  type QueryConstraint,
  query,
  orderBy,
} from 'firebase/firestore'
import { getFirebaseDb } from './client'

export const FIREBASE_COLLECTIONS = {
  rooms: 'rooms',
  players: 'players',
  secrets: 'secrets',
  moves: 'moves',
} as const

export function db(): Firestore {
  return getFirebaseDb()
}

export function roomDocRef(roomId: string) {
  return doc(db(), FIREBASE_COLLECTIONS.rooms, roomId)
}

export function roomPlayersCollectionRef(roomId: string) {
  return collection(roomDocRef(roomId), FIREBASE_COLLECTIONS.players)
}

export function roomPlayerDocRef(roomId: string, seat: 'A' | 'B') {
  return doc(roomPlayersCollectionRef(roomId), seat)
}

export function roomSecretsCollectionRef(roomId: string) {
  return collection(roomDocRef(roomId), FIREBASE_COLLECTIONS.secrets)
}

export function roomSecretDocRef(roomId: string, seat: 'A' | 'B') {
  return doc(roomSecretsCollectionRef(roomId), seat)
}

export function roomMovesCollectionRef(roomId: string) {
  return collection(roomDocRef(roomId), FIREBASE_COLLECTIONS.moves)
}

export function roomMoveDocRef(roomId: string, moveId: string) {
  return doc(roomMovesCollectionRef(roomId), moveId)
}

export function roomMovesOrderedQuery(roomId: string, ...extra: QueryConstraint[]) {
  return query(roomMovesCollectionRef(roomId), orderBy('turnIndex', 'asc'), ...extra)
}

export async function withFirestoreTransaction<T>(callback: Parameters<typeof runTransaction<T>>[1]) {
  return runTransaction(db(), callback)
}

export const serverNow = serverTimestamp
