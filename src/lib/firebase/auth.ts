import {
  GoogleAuthProvider,
  type User,
  type UserCredential,
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  signOut,
} from 'firebase/auth'
import { getFirebaseAuth } from './client'

const googleProvider = new GoogleAuthProvider()
googleProvider.setCustomParameters({ prompt: 'select_account' })

googleProvider.addScope('profile')
googleProvider.addScope('email')

export function subscribeToAuthState(callback: (user: User | null) => void) {
  return onAuthStateChanged(getFirebaseAuth(), callback)
}

export async function ensureAnonymousAuth(): Promise<UserCredential> {
  const auth = getFirebaseAuth()
  if (auth.currentUser) {
    return { user: auth.currentUser } as UserCredential
  }

  return signInAnonymously(auth)
}

export async function signInWithGoogle(): Promise<UserCredential> {
  const auth = getFirebaseAuth()
  return signInWithPopup(auth, googleProvider)
}

export async function signOutFirebaseUser() {
  const auth = getFirebaseAuth()
  if (!auth.currentUser) {
    return
  }
  await signOut(auth)
}

export function getCurrentUser() {
  return getFirebaseAuth().currentUser
}

export function getAuthProviderLabel(user: User | null) {
  if (!user) {
    return 'anonymous'
  }

  return user.providerData.some((provider) => provider.providerId === 'google.com')
    ? 'google'
    : user.isAnonymous
      ? 'anonymous'
      : 'anonymous'
}
