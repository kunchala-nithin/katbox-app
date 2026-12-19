import { useCallback, useEffect, useRef, useState } from 'react'
import { Bell, BellRing, CheckCircle2, LoaderCircle, Volume2, X } from 'lucide-react'
import { apiRequest } from '../services/api'
import {
  createFirebaseServiceWorkerUrl,
  getFirebaseMessaging,
  getFirebaseVapidKey,
  getFirebaseWebConfig,
} from '../services/firebaseWeb'

type Props = {
  apiToken: string | null
  onOpenOrders: () => void
}

type IncomingNotice = {
  title: string
  body: string
  orderId?: string
  isAlarm: boolean
}

function getBrowserDeviceId() {
  const key = 'katbox-admin-web-device-id'
  const existing = window.localStorage.getItem(key)
  if (existing) return existing

  const generated = window.crypto?.randomUUID?.() || `web-${Date.now()}-${Math.random().toString(36).slice(2)}`
  window.localStorage.setItem(key, generated)
  return generated
}

function isOrderAlarm(data: Record<string, string>) {
  const eventType = `${data.eventType || ''} ${data.type || ''} ${data.event || ''}`.toLowerCase()
  const screen = (data.screen || '').toLowerCase()
  return (
    data.role === 'admin' ||
    screen === 'admin-orders' ||
    data.channelId === 'admin_orders_alarm_v2' ||
    data.sound === 'alarm_10s.mp3' ||
    data.sound === 'alarm_10s' ||
    eventType.includes('admin_alarm') ||
    eventType.includes('new_order') ||
    Boolean(data.orderId)
  )
}

function playCustomAlarm(audio: HTMLAudioElement) {
  audio.pause()
  audio.currentTime = 0
  audio.volume = 1
  void audio.play().catch((error) => {
    console.warn('[KatBox Admin] Custom alarm playback was blocked:', error)
  })
}

export default function AdminPushNotifications({ apiToken, onOpenOrders }: Props) {
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported',
  )
  const [enabled, setEnabled] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState<IncomingNotice | null>(null)
  const [showPanel, setShowPanel] = useState(false)
  const [lastReceived, setLastReceived] = useState('')
  const [audioUnlocked, setAudioUnlocked] = useState(false)
  const audioUnlockedRef = useRef(false)
  const alarmAudioRef = useRef<HTMLAudioElement | null>(null)
  const messagingUnsubscribeRef = useRef<(() => void) | null>(null)
  const registeredTokenRef = useRef('')

  const unlockAudio = useCallback(async () => {
    if (!alarmAudioRef.current) {
      alarmAudioRef.current = new Audio('/sounds/alarm_10s.mp3')
      alarmAudioRef.current.preload = 'auto'
    }

    const audio = alarmAudioRef.current
    audio.muted = true
    try {
      await audio.play()
      audio.pause()
      audio.currentTime = 0
      audio.muted = false
      audioUnlockedRef.current = true
      setAudioUnlocked(true)
    } catch (error) {
      audio.muted = false
      audioUnlockedRef.current = false
      setAudioUnlocked(false)
      throw new Error('Your browser blocked alarm audio. Click Enable alarm sound again and allow audio playback.')
    }
  }, [])

  const registerPush = useCallback(async () => {
    if (!apiToken) throw new Error('Your admin session is not ready. Please sign in again.')
    if (!('serviceWorker' in navigator) || !('Notification' in window)) {
      throw new Error('This browser does not support web push notifications.')
    }
    if (!window.isSecureContext) {
      throw new Error('Web push requires HTTPS. Open the deployed admin website using its secure HTTPS address.')
    }
    if (!getFirebaseWebConfig()) {
      throw new Error('Firebase web configuration is incomplete. Add all VITE_FIREBASE_* environment values.')
    }

    const permissionResult = await Notification.requestPermission()
    setPermission(permissionResult)
    if (permissionResult !== 'granted') {
      throw new Error(permissionResult === 'denied'
        ? 'Notifications are blocked for this website. Allow them in your browser site settings.'
        : 'Notification permission was not granted.')
    }

    const serviceWorkerRegistration = await navigator.serviceWorker.register(createFirebaseServiceWorkerUrl(), { scope: '/' })
    await navigator.serviceWorker.ready
    const messaging = getFirebaseMessaging()
    const token = await messaging.getToken({
      vapidKey: getFirebaseVapidKey(),
      serviceWorkerRegistration,
    })

    if (!token) throw new Error('Firebase did not return a browser registration token. Check your Web Push certificate key.')

    await apiRequest('/api/auth/notification-token', apiToken, {
      method: 'POST',
      body: JSON.stringify({
        token,
        role: 'admin',
        appId: 'com.katbox.admin',
        platform: 'web',
        deviceId: getBrowserDeviceId(),
      }),
    })

    registeredTokenRef.current = token
    setEnabled(true)
    setError('')

    messagingUnsubscribeRef.current?.()
    messagingUnsubscribeRef.current = messaging.onMessage((payload) => {
      const data = payload.data || {}
      const title = payload.notification?.title || data.title || 'KatBox Admin'
      const body = payload.notification?.body || data.body || data.message || 'You have a new KatBox update.'
      const alarm = isOrderAlarm(data)

      setNotice({ title, body, orderId: data.orderId, isAlarm: alarm })
      setLastReceived(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }))

      if (alarm && audioUnlockedRef.current && alarmAudioRef.current) {
        playCustomAlarm(alarmAudioRef.current)
      }

    })
  }, [apiToken])

  const enableNotifications = async () => {
    setBusy(true)
    setError('')
    try {
      await unlockAudio()
      await registerPush()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to enable browser notifications.')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (!apiToken || typeof Notification === 'undefined' || Notification.permission !== 'granted' || !getFirebaseWebConfig()) return
    let cancelled = false
    // The existing browser permission is restored after a page reload.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void registerPush()
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to restore browser notifications.')
      })

    return () => {
      cancelled = true
      messagingUnsubscribeRef.current?.()
      messagingUnsubscribeRef.current = null
      if (registeredTokenRef.current) {
        void apiRequest('/api/auth/notification-token', apiToken, {
          method: 'DELETE',
          body: JSON.stringify({ token: registeredTokenRef.current }),
        }).catch(() => undefined)
        registeredTokenRef.current = ''
      }
    }
  }, [apiToken, registerPush])

  useEffect(() => () => {
    messagingUnsubscribeRef.current?.()
    if (alarmAudioRef.current) {
      alarmAudioRef.current.pause()
      alarmAudioRef.current.src = ''
      alarmAudioRef.current = null
    }
  }, [])

  const openOrders = () => {
    setNotice(null)
    setShowPanel(false)
    onOpenOrders()
  }

  return (
    <div className="admin-push-wrap">
      <button
        className={`icon-button notification-button admin-push-trigger ${enabled ? 'admin-push-enabled' : ''}`}
        title={enabled ? 'Browser notifications enabled' : 'Enable browser notifications'}
        aria-label="Browser notification settings"
        onClick={() => setShowPanel((current) => !current)}
      >
        {enabled ? <BellRing size={19} /> : <Bell size={19} />}
        {notice && <span className="notification-dot" />}
      </button>

      {showPanel && (
        <div className="admin-push-panel">
          <div className="admin-push-panel-head">
            <div>
              <strong>Browser alerts</strong>
              <span>Firebase push & order alarms</span>
            </div>
            <button className="admin-push-close" onClick={() => setShowPanel(false)} aria-label="Close alerts panel"><X size={16} /></button>
          </div>
          <div className="admin-push-status-row">
            <span className={`admin-push-status-dot ${enabled ? 'is-enabled' : ''}`} />
            <span>{enabled ? 'This browser is registered' : permission === 'denied' ? 'Browser permission blocked' : 'Notifications are not enabled'}</span>
            {enabled && <CheckCircle2 size={16} />}
          </div>
          {error && <p className="admin-push-error">{error}</p>}
          {!enabled && (
            <button className="admin-push-enable" onClick={() => void enableNotifications()} disabled={busy}>
              {busy ? <LoaderCircle size={15} className="admin-push-spin" /> : <Volume2 size={15} />}
              {busy ? 'Connecting…' : 'Enable notifications & sound'}
            </button>
          )}
          {enabled && !audioUnlocked && (
            <button className="admin-push-enable" onClick={() => void unlockAudio().catch((err) => setError(err instanceof Error ? err.message : 'Could not enable alarm audio.'))}>
              <Volume2 size={15} /> Enable alarm sound on this browser
            </button>
          )}
          {enabled && <p className="admin-push-help">Order alerts ring for 10 seconds while this tab is active. Backend reminders continue every 3 minutes until the chef accepts.</p>}
          {lastReceived && <p className="admin-push-last">Last alert received at {lastReceived}</p>}
        </div>
      )}

      {notice && (
        <div className={`admin-push-toast ${notice.isAlarm ? 'admin-push-toast-alarm' : ''}`} role="status">
          <div className="admin-push-toast-icon"><BellRing size={18} /></div>
          <div className="admin-push-toast-copy">
            <strong>{notice.title}</strong>
            <span>{notice.body}</span>
            {notice.orderId && <small>Order ID: {notice.orderId}</small>}
            <button onClick={openOrders}>Open orders</button>
          </div>
          <button className="admin-push-close" onClick={() => setNotice(null)} aria-label="Dismiss notification"><X size={16} /></button>
        </div>
      )}
    </div>
  )
}
