/* Firebase Cloud Messaging service worker for the KatBox admin website. */
importScripts('https://www.gstatic.com/firebasejs/13.0.0/firebase-app-compat.js')
importScripts('https://www.gstatic.com/firebasejs/13.0.0/firebase-messaging-compat.js')

const configParams = new URL(self.location.href).searchParams
const firebaseConfig = {
  apiKey: configParams.get('apiKey'),
  authDomain: configParams.get('authDomain'),
  projectId: configParams.get('projectId'),
  storageBucket: configParams.get('storageBucket'),
  messagingSenderId: configParams.get('messagingSenderId'),
  appId: configParams.get('appId'),
}

if (firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.messagingSenderId && firebaseConfig.appId) {
  firebase.initializeApp(firebaseConfig)
  const messaging = firebase.messaging()

  messaging.onBackgroundMessage((payload) => {
    // Notification payloads are displayed automatically by FCM in the background.
    // Data-only messages need an explicit browser notification.
    if (payload.notification) return

    const data = payload.data || {}
    const title = data.title || 'KatBox Admin'
    const options = {
      body: data.body || data.message || 'You have a new KatBox update.',
      icon: '/favicon.svg',
      badge: '/favicon.svg',
      tag: data.orderId ? `katbox-order-${data.orderId}` : `katbox-${Date.now()}`,
      renotify: Boolean(data.orderId),
      data: {
        url: data.url || (data.screen === 'admin-orders' ? '/?page=All%20Orders' : '/'),
        orderId: data.orderId || '',
        eventType: data.eventType || data.type || '',
      },
    }

    return self.registration.showNotification(title, options)
  })
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const notificationData = event.notification.data || {}
  const fcmData = notificationData.FCM_MSG?.data || notificationData.data || notificationData
  const fallbackUrl = fcmData.screen === 'admin-orders' ? '/?page=All%20Orders' : '/'
  const targetUrl = new URL(fcmData.url || fallbackUrl, self.location.origin).href

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.navigate(targetUrl)
          return client.focus()
        }
      }
      return self.clients.openWindow(targetUrl)
    }),
  )
})
