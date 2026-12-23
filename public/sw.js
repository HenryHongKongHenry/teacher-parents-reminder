/* Service Worker for 家校小助手 PWA (Web Push + Notification Click) */

const SW_VERSION = 'v2'

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

/**
 * 接收來自 Supabase Edge Function (daily-reminder: 06:00 / 18:00 HKT) 的 Web Push 推播
 */
self.addEventListener('push', (event) => {
  let payload = {
    title: '🌻 家校小助手 · 每日提醒',
    body: '你有今日返學天氣提示或待交通告，撳入嚟睇睇啦！',
    url: '/',
    tag: `hk-school-reminder-${SW_VERSION}`,
  }

  if (event.data) {
    try {
      const parsed = event.data.json()
      payload = {
        title: parsed.title || payload.title,
        body: parsed.body || payload.body,
        url: parsed.url || '/',
        tag: parsed.tag || payload.tag,
      }
    } catch {
      const text = event.data.text()
      if (text) {
        payload.body = text
      }
    }
  }

  const options = {
    body: payload.body,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: payload.tag,
    renotify: true,
    vibrate: [160, 80, 160],
    data: {
      url: payload.url || '/',
    },
  }

  event.waitUntil(self.registration.showNotification(payload.title, options))
})

/**
 * 家長點擊推播通知時，直接聚焦或打開 App 首頁 (/)
 */
self.addEventListener('notificationclick', (event) => {
  event.notification.close()

  const rawUrl = event.notification.data?.url || '/'
  const targetUrl = new URL(rawUrl, self.location.origin).href

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.startsWith(self.location.origin) && 'focus' in client) {
            if ('navigate' in client && client.url !== targetUrl) {
              return client.navigate(targetUrl).then(() => client.focus())
            }
            return client.focus()
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl)
        }
        return undefined
      }),
  )
})
