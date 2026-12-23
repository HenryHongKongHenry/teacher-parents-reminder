import {
  Bell,
  BellOff,
  Loader2,
  Moon,
  Smartphone,
  Sun,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { isSupabaseConfigured } from '../lib/supabase'
import {
  deletePushSubscription,
  fetchUserPushSubscription,
  upsertPushSubscription,
} from '../services/supabaseData'
import {
  getExistingPushEndpoint,
  needsIosInstallForPush,
  subscribeBrowserPush,
  unsubscribeBrowserPush,
} from '../utils/pwa'
import { IosInstallGuideModal } from './IosInstallGuideModal'

interface PushReminderCardProps {
  userId: string
  onNotify: (message: string) => void
  /** Optional prefix so the card can live on both 【今日】 and 【我的上傳】 without duplicate IDs */
  idPrefix?: string
  /** Auto-open the 2-step guide modal once per session on iOS Safari (non-standalone) */
  autoPopupIosGuide?: boolean
}

interface StoredPushPrefs {
  enabled: boolean
  enabled_0600: boolean
  enabled_1800: boolean
  endpoint?: string
  subscription_json?: Record<string, unknown>
}

const PUSH_PREFS_STORAGE_KEY = 'hk-school-push-prefs-v3'
const PUSH_SYNC_EVENT = 'hk-push-prefs-sync'
const IOS_AUTO_GUIDE_SESSION_KEY = 'hk-ios-guide-auto-shown-v1'

function loadStoredPrefs(): StoredPushPrefs {
  try {
    const raw = window.localStorage.getItem(PUSH_PREFS_STORAGE_KEY)
    if (!raw) {
      return { enabled: false, enabled_0600: false, enabled_1800: false }
    }
    const parsed = JSON.parse(raw) as Partial<StoredPushPrefs>
    const e0600 = Boolean(parsed.enabled && (parsed.enabled_0600 ?? true))
    const e1800 = Boolean(parsed.enabled && (parsed.enabled_1800 ?? true))
    return {
      enabled: e0600 || e1800,
      enabled_0600: e0600,
      enabled_1800: e1800,
      endpoint: parsed.endpoint,
      subscription_json: parsed.subscription_json,
    }
  } catch {
    return { enabled: false, enabled_0600: false, enabled_1800: false }
  }
}

function saveAndBroadcastPrefs(prefs: StoredPushPrefs) {
  try {
    window.localStorage.setItem(PUSH_PREFS_STORAGE_KEY, JSON.stringify(prefs))
    window.dispatchEvent(new CustomEvent(PUSH_SYNC_EVENT))
  } catch {
    // ignore storage errors
  }
}

export function PushReminderCard({
  userId,
  onNotify,
  idPrefix = '',
  autoPopupIosGuide = false,
}: PushReminderCardProps) {
  const iosNeedsHomeScreen = needsIosInstallForPush()

  const [prefs, setPrefs] = useState<StoredPushPrefs>(() => loadStoredPrefs())
  const [isBusy, setIsBusy] = useState(false)
  const [showIosGuide, setShowIosGuide] = useState<boolean>(() => {
    if (!autoPopupIosGuide || !iosNeedsHomeScreen) return false
    try {
      if (window.sessionStorage.getItem(IOS_AUTO_GUIDE_SESSION_KEY)) {
        return false
      }
      window.sessionStorage.setItem(IOS_AUTO_GUIDE_SESSION_KEY, '1')
      return true
    } catch {
      return false
    }
  })

  // Keep multiple PushReminderCard instances (e.g. 【今日】 & 【我的上傳】) synchronized
  useEffect(() => {
    const handleSync = () => {
      setPrefs(loadStoredPrefs())
    }
    window.addEventListener(PUSH_SYNC_EVENT, handleSync)
    return () => window.removeEventListener(PUSH_SYNC_EVENT, handleSync)
  }, [])

  // Hydrate existing subscription flags from Supabase `push_subscriptions` when logged in
  useEffect(() => {
    if (!isSupabaseConfigured || !userId) return
    let cancelled = false

    void (async () => {
      try {
        const browserEndpoint = await getExistingPushEndpoint()
        const remote = await fetchUserPushSubscription(
          userId,
          browserEndpoint ?? undefined,
        )
        if (cancelled || !remote) return

        const active = remote.enabled_0600 || remote.enabled_1800
        const hydrated: StoredPushPrefs = {
          enabled: active,
          enabled_0600: remote.enabled_0600,
          enabled_1800: remote.enabled_1800,
          endpoint: remote.endpoint,
          subscription_json: remote.subscription_json,
        }
        setPrefs(hydrated)
        try {
          window.localStorage.setItem(
            PUSH_PREFS_STORAGE_KEY,
            JSON.stringify(hydrated),
          )
        } catch {
          // ignore
        }
      } catch {
        // non-blocking remote hydration
      }
    })()

    return () => {
      cancelled = true
    }
  }, [userId])

  const isAnyEnabled = prefs.enabled && (prefs.enabled_0600 || prefs.enabled_1800)
  const is0600Active = isAnyEnabled && prefs.enabled_0600
  const is1800Active = isAnyEnabled && prefs.enabled_1800

  const persistRemotePrefs = async (next: StoredPushPrefs) => {
    if (!isSupabaseConfigured || !next.subscription_json || !next.endpoint) return
    await upsertPushSubscription({
      user_id: userId,
      endpoint: next.endpoint,
      subscription_json: next.subscription_json,
      enabled_0600: next.enabled ? next.enabled_0600 : false,
      enabled_1800: next.enabled ? next.enabled_1800 : false,
    })
  }

  const ensureSubscribed = async (): Promise<{
    endpoint: string
    subscriptionJson: Record<string, unknown>
    mode: 'live_push' | 'local_preview'
  }> => {
    if (prefs.endpoint && prefs.subscription_json && !prefs.subscription_json.previewOnly) {
      return {
        endpoint: prefs.endpoint,
        subscriptionJson: prefs.subscription_json,
        mode: 'live_push',
      }
    }
    const result = await subscribeBrowserPush()
    const endpoint =
      typeof result.subscriptionJson.endpoint === 'string'
        ? result.subscriptionJson.endpoint
        : `local://${Date.now()}`
    return {
      endpoint,
      subscriptionJson: result.subscriptionJson,
      mode: result.mode,
    }
  }

  /** Toggle both 06:00 and 18:00 ON or OFF at once */
  const handleToggleMaster = async () => {
    if (isBusy) return

    if (!isAnyEnabled && iosNeedsHomeScreen) {
      setShowIosGuide(true)
      return
    }

    setIsBusy(true)
    try {
      if (!isAnyEnabled) {
        const sub = await ensureSubscribed()
        const next: StoredPushPrefs = {
          enabled: true,
          enabled_0600: true,
          enabled_1800: true,
          endpoint: sub.endpoint,
          subscription_json: sub.subscriptionJson,
        }
        await persistRemotePrefs(next)
        setPrefs(next)
        saveAndBroadcastPrefs(next)
        onNotify(
          sub.mode === 'live_push'
            ? '🔔 已開啟早上 06:00 及黃昏 18:00 自動推播提醒！'
            : '🔔 已儲存每日 06:00 及 18:00 提醒設定（填入 VAPID 公鑰即可收背景推播）',
        )
      } else {
        const endpoint = (await unsubscribeBrowserPush()) ?? prefs.endpoint
        if (isSupabaseConfigured) {
          await deletePushSubscription(userId, endpoint)
        }
        const next: StoredPushPrefs = {
          enabled: false,
          enabled_0600: false,
          enabled_1800: false,
        }
        setPrefs(next)
        saveAndBroadcastPrefs(next)
        onNotify('已暫停每日自動推播提醒')
      }
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : '未能開啟通知，請檢查瀏覽器權限',
      )
    } finally {
      setIsBusy(false)
    }
  }

  /** Independently toggle 早上 06:00 or 黃昏 18:00 (auto-subscribes if currently off!) */
  const handleToggleIndependentSlot = async (
    slot: 'enabled_0600' | 'enabled_1800',
  ) => {
    if (isBusy) return

    const currentVal = slot === 'enabled_0600' ? is0600Active : is1800Active
    const nextVal = !currentVal

    if (nextVal && iosNeedsHomeScreen) {
      setShowIosGuide(true)
      return
    }

    const next0600 = slot === 'enabled_0600' ? nextVal : is0600Active
    const next1800 = slot === 'enabled_1800' ? nextVal : is1800Active
    const nextAny = next0600 || next1800

    setIsBusy(true)
    try {
      if (!nextAny) {
        // Both slots turned off -> clean up push subscription
        const endpoint = (await unsubscribeBrowserPush()) ?? prefs.endpoint
        if (isSupabaseConfigured) {
          await deletePushSubscription(userId, endpoint)
        }
        const next: StoredPushPrefs = {
          enabled: false,
          enabled_0600: false,
          enabled_1800: false,
        }
        setPrefs(next)
        saveAndBroadcastPrefs(next)
        onNotify('已關閉所有每日推播時段')
      } else {
        const sub = await ensureSubscribed()
        const next: StoredPushPrefs = {
          enabled: true,
          enabled_0600: next0600,
          enabled_1800: next1800,
          endpoint: sub.endpoint,
          subscription_json: sub.subscriptionJson,
        }
        await persistRemotePrefs(next)
        setPrefs(next)
        saveAndBroadcastPrefs(next)

        const slotLabel =
          slot === 'enabled_0600'
            ? '☀️ 早上 06:00（天氣＋今日事項）'
            : '🌙 黃昏 18:00（聽日通告提醒）'
        onNotify(nextVal ? `已開啟 ${slotLabel}` : `已關閉 ${slotLabel}`)
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '更新提醒時段失敗，請重試')
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <>
      <section aria-label="每日返學及通告提醒設定">
        <div
          className={`rounded-3xl border-[1.5px] p-4 shadow-[0_8px_22px_-10px_rgba(120,95,65,0.16)] transition-colors ${
            isAnyEnabled
              ? 'border-[#BFEBD7] bg-gradient-to-br from-[#EFFBF5] to-[#FFFDF7]'
              : 'border-[#FFE3A3] bg-gradient-to-br from-[#FFF9EA] to-white'
          }`}
        >
          {/* Card Header + Master All-in-One Switch */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-2xs ${
                  isAnyEnabled
                    ? 'bg-[#52C498] text-white'
                    : 'bg-[#FFB830] text-[#3B3028]'
                }`}
              >
                {isBusy ? (
                  <Loader2 className="h-5.5 w-5.5 animate-spin" />
                ) : isAnyEnabled ? (
                  <Bell className="h-6 w-6" strokeWidth={2.5} />
                ) : (
                  <BellOff className="h-6 w-6" strokeWidth={2.3} />
                )}
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="text-[17px] leading-snug font-black text-[#3B3028]">
                    🔔 每日返學／通告提醒
                  </h2>
                  {isAnyEnabled && (
                    <span className="rounded-full bg-[#52C498]/15 px-2 py-0.5 text-[11px] font-black text-[#2D7A5B]">
                      運作中
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[13px] font-bold text-[#786B5E]">
                  香港時間自動推播 · 撳通知直接打開首頁
                </p>
              </div>
            </div>

            <button
              id={`${idPrefix}btn-toggle-daily-push`}
              type="button"
              role="switch"
              aria-checked={isAnyEnabled}
              aria-label="一鍵開關全部每日提醒"
              disabled={isBusy}
              onClick={() => void handleToggleMaster()}
              className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition active:scale-95 disabled:opacity-60 ${
                isAnyEnabled ? 'bg-[#52C498]' : 'bg-[#E3D9CB]'
              }`}
            >
              <span
                className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform ${
                  isAnyEnabled ? 'translate-x-7' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Auto-detected iOS Safari non-standalone warning banner */}
          {iosNeedsHomeScreen && (
            <button
              id={`${idPrefix}btn-ios-detected-banner`}
              type="button"
              onClick={() => setShowIosGuide(true)}
              className="mt-3 flex w-full items-start gap-2.5 rounded-2xl border border-[#FFD18B] bg-[#FFF3D6] px-3.5 py-2.5 text-left text-[13px] leading-snug font-black text-[#8A5A00] transition active:scale-95"
            >
              <Smartphone className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#D98800]" />
              <span>
                偵測到 iOS Safari 未加入主畫面：按底部「分享」按鈕 → 揀「加入主畫面」，再從桌面打開先收到通知呀！（撳此睇圖解）
              </span>
            </button>
          )}

          {/* Two Independent Slot Switches */}
          <div className="mt-3.5 space-y-2.5">
            {/* Slot 1: 06:00 HKT */}
            <div
              className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 transition-colors ${
                is0600Active
                  ? 'border-[#BFEBD7] bg-white shadow-2xs'
                  : 'border-[#F3ECE1] bg-white/85'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    is0600Active
                      ? 'bg-[#FFF3D6] text-[#D98800]'
                      : 'bg-[#F6F0E4] text-[#9C8F82]'
                  }`}
                >
                  <Sun className="h-5 w-5" strokeWidth={2.4} />
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] leading-snug font-black text-[#3B3028]">
                    早上 06:00（天氣＋今日事項）
                  </p>
                  <p className="text-[12px] font-bold text-[#786B5E]">
                    天文台氣溫警告＋今日活動與截數通告
                  </p>
                </div>
              </div>

              <button
                id={`${idPrefix}btn-slot-0600`}
                type="button"
                role="switch"
                aria-checked={is0600Active}
                aria-label="早上 06:00（天氣＋今日事項）"
                disabled={isBusy}
                onClick={() => void handleToggleIndependentSlot('enabled_0600')}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition active:scale-95 disabled:opacity-60 ${
                  is0600Active ? 'bg-[#52C498]' : 'bg-[#E3D9CB]'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                    is0600Active ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Slot 2: 18:00 HKT */}
            <div
              className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 transition-colors ${
                is1800Active
                  ? 'border-[#BFEBD7] bg-white shadow-2xs'
                  : 'border-[#F3ECE1] bg-white/85'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    is1800Active
                      ? 'bg-[#EBF6FF] text-[#1E75C9]'
                      : 'bg-[#F6F0E4] text-[#9C8F82]'
                  }`}
                >
                  <Moon className="h-5 w-5" strokeWidth={2.4} />
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] leading-snug font-black text-[#3B3028]">
                    黃昏 18:00（聽日通告提醒）
                  </p>
                  <p className="text-[12px] font-bold text-[#786B5E]">
                    聽日及未來 3 日到期回條＋聽日特別活動
                  </p>
                </div>
              </div>

              <button
                id={`${idPrefix}btn-slot-1800`}
                type="button"
                role="switch"
                aria-checked={is1800Active}
                aria-label="黃昏 18:00（聽日通告提醒）"
                disabled={isBusy}
                onClick={() => void handleToggleIndependentSlot('enabled_1800')}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition active:scale-95 disabled:opacity-60 ${
                  is1800Active ? 'bg-[#52C498]' : 'bg-[#E3D9CB]'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                    is1800Active ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Footer helper + 2-step iOS guide entry */}
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#F3ECE1] pt-2.5">
            <span className="truncate text-[12px] font-bold text-[#786B5E]">
              {iosNeedsHomeScreen
                ? '📱 iPhone / iPad 須先加入桌面'
                : '✨ 支援加到手機主畫面當 App 用'}
            </span>
            <button
              id={`${idPrefix}btn-open-ios-guide`}
              type="button"
              onClick={() => setShowIosGuide(true)}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FFF3D6] px-3 py-1.5 text-[12px] font-black whitespace-nowrap text-[#9C6500] transition active:scale-95 hover:bg-[#FFE8B3]"
            >
              <Smartphone className="h-3.5 w-3.5 shrink-0" />
              iOS 加入主畫面教學
            </button>
          </div>
        </div>
      </section>

      <IosInstallGuideModal
        isOpen={showIosGuide}
        onClose={() => setShowIosGuide(false)}
      />
    </>
  )
}
