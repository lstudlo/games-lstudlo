import { initializeApp, type FirebaseApp, getApps, getApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore'

interface FirebaseServices {
  app: FirebaseApp
  auth: Auth
  db: Firestore
}

interface FirebaseEnvConfig {
  apiKey: string
  authDomain: string
  projectId: string
  storageBucket?: string
  messagingSenderId?: string
  appId: string
  measurementId?: string
}

let cachedServices: FirebaseServices | null = null
let emulatorsConnected = false

function readFirebaseEnv(): FirebaseEnvConfig | null {
  const env = import.meta.env

  const required = [
    env.VITE_FIREBASE_API_KEY,
    env.VITE_FIREBASE_AUTH_DOMAIN,
    env.VITE_FIREBASE_PROJECT_ID,
    env.VITE_FIREBASE_APP_ID,
  ]

  if (required.some((value) => !value)) {
    return null
  }

  return {
    apiKey: env.VITE_FIREBASE_API_KEY!,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN!,
    projectId: env.VITE_FIREBASE_PROJECT_ID!,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.VITE_FIREBASE_APP_ID!,
    measurementId: env.VITE_FIREBASE_MEASUREMENT_ID,
  }
}

function shouldUseEmulators() {
  return import.meta.env.VITE_FIREBASE_USE_EMULATORS === 'true'
}

function connectEmulatorsIfEnabled(services: FirebaseServices) {
  if (!shouldUseEmulators() || emulatorsConnected) {
    return
  }

  const authHost = import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099'
  const firestoreHost = import.meta.env.VITE_FIREBASE_FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080'

  connectAuthEmulator(services.auth, `http://${authHost}`, { disableWarnings: true })

  const [host, portValue] = firestoreHost.split(':')
  const port = Number(portValue)
  connectFirestoreEmulator(services.db, host, Number.isFinite(port) ? port : 8080)

  emulatorsConnected = true
}

export function isFirebaseConfigured() {
  return readFirebaseEnv() !== null
}

export function getFirebaseConfigErrorMessage() {
  return 'Firebase is not configured. Add VITE_FIREBASE_* values to your .env.local file.'
}

export function getFirebaseServices(): FirebaseServices {
  if (cachedServices) {
    return cachedServices
  }

  const config = readFirebaseEnv()
  if (!config) {
    throw new Error(getFirebaseConfigErrorMessage())
  }

  const app = getApps().length > 0 ? getApp() : initializeApp(config)
  const auth = getAuth(app)
  const db = getFirestore(app)

  cachedServices = { app, auth, db }
  connectEmulatorsIfEnabled(cachedServices)

  return cachedServices
}

export function getFirebaseAuth() {
  return getFirebaseServices().auth
}

export function getFirebaseDb() {
  return getFirebaseServices().db
}
