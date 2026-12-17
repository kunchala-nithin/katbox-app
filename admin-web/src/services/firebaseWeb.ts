/*
 * Firebase Web Messaging bootstrap.
 * The Firebase compat SDK is loaded from Google's official CDN in index.html,
 * avoiding a second Firebase app bundle in this Vite dashboard.
 */

export type FirebaseWebConfig = {
  apiKey: string
  authDomain: string
  projectId: string
  storageBucket: string
  messagingSenderId: string
  appId: string
}

type FirebaseMessagePayload = {
  notification?: { title?: string; body?: string; image?: string }
  data?: Record<string, string>
}

type FirebaseMessagingCompat = {
  getToken(options: { vapidKey: string; serviceWorkerRegistration: ServiceWorkerRegistration }): Promise<string>
  onMessage(callback: (payload: FirebaseMessagePayload) => void): () => void
}

type FirebaseCompat = {
  apps: unknown[]
  initializeApp(config: FirebaseWebConfig): unknown
  messaging(): FirebaseMessagingCompat
}

declare global {
  interface Window {
    firebase?: FirebaseCompat
  }
}

export function getFirebaseWebConfig(): FirebaseWebConfig | null {
  const values = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim(),
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim(),
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim(),
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim(),
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim(),
    appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim(),
  }

  if (Object.values(values).some((value) => !value)) return null
  return values as FirebaseWebConfig
}

export function getFirebaseMessaging(): FirebaseMessagingCompat {
  const firebase = window.firebase
  if (!firebase) {
    throw new Error('Firebase Web SDK did not load. Refresh the page and try again.')
  }

  const config = getFirebaseWebConfig()
  if (!config) {
    throw new Error('Firebase web configuration is missing. Add the VITE_FIREBASE_* values to the admin-web environment.')
  }

  if (firebase.apps.length === 0) firebase.initializeApp(config)
  return firebase.messaging()
}

export function getFirebaseVapidKey(): string {
  const key = import.meta.env.VITE_FIREBASE_VAPID_KEY?.trim()
  if (!key) throw new Error('VITE_FIREBASE_VAPID_KEY is missing. Add the Web Push certificate key from Firebase Console.')
  return key
}

export function createFirebaseServiceWorkerUrl(): string {
  const config = getFirebaseWebConfig()
  if (!config) throw new Error('Firebase web configuration is incomplete.')

  const url = new URL('/firebase-messaging-sw.js', window.location.origin)
  Object.entries(config).forEach(([key, value]) => url.searchParams.set(key, value))
  return url.toString()
}
