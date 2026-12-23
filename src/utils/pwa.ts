export const VAPID_PUBLIC_KEY =
  (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined)?.trim() ?? ''

export const isVapidConfigured =
  Boolean(VAPID_PUBLIC_KEY) && !VAPID_PUBLIC_KEY.includes('your-web-push-vapid')

/**
 * Detect iPhone / iPad (including iPadOS reporting Macintosh UA with multi-touch).
 */
export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  const isClassicIos = /iPad|iPhone|iPod/.test(ua)
  const isIpadOsDesktopUa =
    /Macintosh/.test(ua) &&
    typeof navigator.maxTouchPoints === 'number' &&
    navigator.maxTouchPoints > 1
  return isClassicIos || isIpadOsDesktopUa
}

/**
 * Detect if the PWA is currently launched in Standalone (Home Screen) mode.
 */
export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false
  const mediaStandalone = window.matchMedia?.('(display-mode: standalone)').matches
  const iosStandalone = Boolean(
    (navigator as Navigator & { standalone?: boolean }).standalone,
  )
  return Boolean(mediaStandalone || iosStandalone)
}

/**
 * Detect iOS Safari when not yet added to Home Screen (or `?simulate_ios=1` for testing).
 * On iOS 16.4+, Web Push only works when launched as a Home Screen Web App.
 */
export function needsIosInstallForPush(): boolean {
  if (typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search)
      if (params.get('simulate_ios') === '1') return true
    } catch {
      // ignore URL parsing errors
    }
  }
  return isIosDevice() && !isStandalonePwa()
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const buffer = new ArrayBuffer(rawData.length)
  const outputArray = new Uint8Array(buffer)
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

/**
 * Register the root Service Worker (/sw.js) for PWA & Web Push support.
 */
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null
  }
  try {
    return await navigator.serviceWorker.register('/sw.js', { scope: '/' })
  } catch {
    return null
  }
}

export async function getExistingPushEndpoint(): Promise<string | null> {
  if (!isWebPushSupported()) return null
  try {
    const registration = await navigator.serviceWorker.getRegistration('/sw.js')
    const sub = await registration?.pushManager.getSubscription()
    return sub?.endpoint ?? null
  } catch {
    return null
  }
}

export interface WebPushSubscribeResult {
  mode: 'live_push' | 'local_preview'
  subscriptionJson: Record<string, unknown>
}

/**
 * Request notification permission and obtain a real PushSubscription JSON when VAPID + PushManager are available.
 * Gracefully falls back to local preference mode if VAPID key is not yet configured.
 */
export async function subscribeBrowserPush(): Promise<WebPushSubscribeResult> {
  if (!isWebPushSupported()) {
    return {
      mode: 'local_preview',
      subscriptionJson: {
        endpoint: `local-device://${navigator.userAgent.slice(0, 24)}`,
        previewOnly: true,
      },
    }
  }

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    throw new Error('你尚未允許通知權限，請喺瀏覽器或手機設定開啟通知後再試。')
  }

  if (!isVapidConfigured) {
    return {
      mode: 'local_preview',
      subscriptionJson: {
        endpoint: `local-vapid-pending://${Date.now()}`,
        previewOnly: true,
      },
    }
  }

  const registration =
    (await registerServiceWorker()) ?? (await navigator.serviceWorker.ready)

  const existing = await registration.pushManager.getSubscription()
  if (existing) {
    return {
      mode: 'live_push',
      subscriptionJson: existing.toJSON() as Record<string, unknown>,
    }
  }

  const created = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
  })

  return {
    mode: 'live_push',
    subscriptionJson: created.toJSON() as Record<string, unknown>,
  }
}

export async function unsubscribeBrowserPush(): Promise<string | null> {
  if (!isWebPushSupported()) return null
  try {
    const registration = await navigator.serviceWorker.getRegistration('/sw.js')
    const sub = await registration?.pushManager.getSubscription()
    if (!sub) return null
    const endpoint = sub.endpoint
    await sub.unsubscribe()
    return endpoint
  } catch {
    return null
  }
}
