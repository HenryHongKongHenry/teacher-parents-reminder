// Supabase Edge Function: daily-reminder
// 路徑：supabase/functions/daily-reminder/index.ts
// 接收 JSON Body: { "slot": "0600" | "1800" }
// - 06:00 HKT (Cron: 0 22 * * * UTC): 香港天文台即時氣溫與警告 + 今日活動 + 今日截數未交通告
// - 18:00 HKT (Cron: 0 10 * * * UTC): 聽日及未來 3 日內到期未交通告 + 聽日特別活動提醒

import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

type ReminderSlot = '0600' | '1800'

interface EventRow {
  id: string
  class_id: string | null
  title: string
  category: 'notice' | 'activity' | 'holiday' | 'admin'
  event_date: string | null
  due_date: string | null
  requires_upload: boolean
}

interface SubmissionRow {
  event_id: string
  parent_id: string
}

interface ProfileRow {
  id: string
  role: 'parent' | 'teacher'
  student_name: string | null
  class_id: string | null
}

interface PushSubscriptionRow {
  id: string
  user_id: string
  endpoint: string
  subscription_json: webpush.PushSubscription & { previewOnly?: boolean }
  enabled_0600: boolean
  enabled_1800: boolean
}

interface HkoMorningWeather {
  emoji: string
  tempText: string
  weatherPhrase: string
  severeWarning: string | null
}

const HKO_URLS = {
  rhrread:
    'https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=rhrread&lang=tc',
  flw: 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=flw&lang=tc',
  warnsum:
    'https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=warnsum&lang=tc',
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Content-Type': 'application/json; charset=utf-8',
}

/** 取得香港時區 (Asia/Hong_Kong) YYYY-MM-DD 日期字串 */
function getHongKongDateISO(deltaDays = 0): string {
  const targetMs = Date.now() + deltaDays * 24 * 60 * 60 * 1000
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Hong_Kong',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(targetMs))

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026'
  const month = parts.find((p) => p.type === 'month')?.value ?? '01'
  const day = parts.find((p) => p.type === 'day')?.value ?? '01'
  return `${year}-${month}-${day}`
}

function pickMorningEmoji(
  iconCode: number | null,
  hasSevere: boolean,
  hasRain: boolean,
): string {
  if (hasSevere) return '⚠️'
  if (iconCode === 65) return '⛈️'
  if (hasRain || (iconCode !== null && [53, 54, 62, 63, 64].includes(iconCode))) {
    return '🌦️'
  }
  if (iconCode === 50 || iconCode === 90) return '☀️'
  if (iconCode === 51 || iconCode === 52) return '🌤️'
  return '🌤️'
}

async function fetchJsonSafe<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' } })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

/** 抓取香港天文台即時氣溫、預報與警告 */
async function fetchHkoMorningWeather(): Promise<HkoMorningWeather> {
  const [rhrread, flw, warnsum] = await Promise.all([
    fetchJsonSafe<{
      temperature?: { data?: Array<{ place?: string; value?: number }> }
      rainfall?: { data?: Array<{ max?: number; main?: string }> }
      icon?: number[]
    }>(HKO_URLS.rhrread),
    fetchJsonSafe<{ forecastDesc?: string }>(HKO_URLS.flw),
    fetchJsonSafe<
      Record<string, { code?: string; type?: string; actionCode?: string }>
    >(HKO_URLS.warnsum),
  ])

  const warnings: string[] = []
  const tc = warnsum?.WTCSGNL
  if (tc && tc.actionCode !== 'CANCEL') {
    const code = (tc.code ?? '').toUpperCase()
    if (
      code === 'TC3' ||
      code.startsWith('TC8') ||
      code === 'TC9' ||
      code === 'TC10'
    ) {
      warnings.push(
        tc.type || (code === 'TC3' ? '三號強風信號' : '八號或以上熱帶氣旋警告'),
      )
    }
  }

  const rainWarn = warnsum?.WRAIN
  if (rainWarn && rainWarn.actionCode !== 'CANCEL') {
    const code = (rainWarn.code ?? '').toUpperCase()
    if (code === 'WRAINA') warnings.push('黃色暴雨警告')
    else if (code === 'WRAINR') warnings.push('紅色暴雨警告')
    else if (code === 'WRAINB') warnings.push('黑色暴雨警告')
  }

  const severeWarning = warnings.length > 0 ? warnings.join('・') : null

  const tempData = rhrread?.temperature?.data ?? []
  const currentTemp =
    tempData.find((t) => t.place === '香港天文台')?.value ??
    tempData.find((t) => typeof t.value === 'number')?.value ??
    null
  const tempText = currentTemp !== null ? `${currentTemp}°C` : ''

  const maxRain = (rhrread?.rainfall?.data ?? []).reduce(
    (acc, item) =>
      item.main !== 'TRUE' && typeof item.max === 'number'
        ? Math.max(acc, item.max)
        : acc,
    0,
  )

  const sanitizedForecast = (flw?.forecastDesc ?? '').replace(
    /(?:不大可能|不會|無)有?雨/g,
    '',
  )
  const hasMicroRain = /微雨/.test(sanitizedForecast)
  const hasShowerOrRain =
    maxRain > 0 ||
    /(驟雨|雷暴|微雨|有雨|大雨|暴雨)/.test(sanitizedForecast) ||
    Boolean(rainWarn && rainWarn.actionCode !== 'CANCEL')

  const rawShortDesc = (flw?.forecastDesc ?? '')
    .split('。')[0]
    ?.replace(/[，,]?\s*(?:日間)?(?:最高|最低)?氣溫.*$/, '')
    .trim()
  const shortDesc = rawShortDesc
    ? rawShortDesc.length > 12
      ? `${rawShortDesc.slice(0, 12)}…`
      : rawShortDesc
    : '天色大致良好'

  let weatherPhrase = shortDesc
  if (hasShowerOrRain) {
    weatherPhrase = hasMicroRain ? '有微雨記得帶遮' : '有雨記得帶遮同後備衫'
  } else if (currentTemp !== null && currentTemp <= 16) {
    weatherPhrase = '天氣凍記得著多件衫'
  } else if (currentTemp !== null && currentTemp >= 31) {
    weatherPhrase = '天氣熱記得帶夠水'
  }

  const iconCode = Array.isArray(rhrread?.icon) ? rhrread.icon[0] ?? null : null

  return {
    emoji: pickMorningEmoji(iconCode, Boolean(severeWarning), hasShowerOrRain),
    tempText,
    weatherPhrase,
    severeWarning,
  }
}

/**
 * 06:00 HKT 推播組合邏輯
 * 範例：「🌤️ 早安！今日 22°C 有微雨記得帶遮｜提提你：今日要交《秋季旅行回條》📋」
 */
function buildMorningNotification(
  hko: HkoMorningWeather,
  todayPendingNotices: EventRow[],
  todayActivities: EventRow[],
  studentName: string | null,
): { title: string; body: string } {
  const lead = hko.severeWarning
    ? `${hko.emoji} 早安！現正生效：${hko.severeWarning}${hko.tempText ? `（${hko.tempText}）` : ''}，請留意教育局停課安排`
    : `${hko.emoji} 早安！今日 ${[hko.tempText, hko.weatherPhrase].filter(Boolean).join(' ')}`

  const reminders: string[] = []

  if (todayPendingNotices.length === 1) {
    reminders.push(`提提你：今日要交《${todayPendingNotices[0].title}》📋`)
  } else if (todayPendingNotices.length > 1) {
    reminders.push(
      `提提你：今日要交《${todayPendingNotices[0].title}》等 ${todayPendingNotices.length} 份通告 📋`,
    )
  }

  if (todayActivities.length > 0) {
    const first = todayActivities[0]
    if (first.category === 'holiday') {
      reminders.push(`今日係《${first.title}》假期 🎈`)
    } else {
      reminders.push(`今日有《${first.title}》活動 🎒`)
    }
  }

  const tail =
    reminders.length > 0
      ? reminders.join('；')
      : `祝${studentName ? ` ${studentName}` : '小朋友'}今日返學開開心心 🌻`

  return {
    title: hko.severeWarning
      ? '⚠️ 家校小助手 · 天氣警告與返學提示'
      : '🌻 家校小助手 · 早上 06:00 返學提醒',
    body: `${lead}｜${tail}`,
  }
}

/**
 * 18:00 HKT 推播組合邏輯
 * 範例：「🌙 放學提提你：聽日係《旅行回條》截止日，今晚記得影相上傳呀！」
 */
function buildEveningNotification(
  tomorrowPendingNotices: EventRow[],
  later3DayPendingNotices: EventRow[],
  tomorrowActivities: EventRow[],
): { title: string; body: string } | null {
  const segments: string[] = []

  if (tomorrowPendingNotices.length === 1) {
    segments.push(
      `聽日係《${tomorrowPendingNotices[0].title}》截止日，今晚記得影相上傳呀！`,
    )
  } else if (tomorrowPendingNotices.length > 1) {
    segments.push(
      `聽日係《${tomorrowPendingNotices[0].title}》等 ${tomorrowPendingNotices.length} 份通告截止日，今晚記得影相上傳呀！`,
    )
  } else if (later3DayPendingNotices.length === 1) {
    segments.push(
      `《${later3DayPendingNotices[0].title}》將於未來 3 日內截止，有空記得影相上傳呀 📋`,
    )
  } else if (later3DayPendingNotices.length > 1) {
    segments.push(
      `未來 3 日內有《${later3DayPendingNotices[0].title}》等 ${later3DayPendingNotices.length} 份通告到期，記得影相上傳呀 📋`,
    )
  }

  if (tomorrowActivities.length === 1) {
    segments.push(
      `聽日有特別活動《${tomorrowActivities[0].title}》，記得幫小朋友執齊物品呀 🎒`,
    )
  } else if (tomorrowActivities.length > 1) {
    segments.push(
      `聽日有《${tomorrowActivities[0].title}》等 ${tomorrowActivities.length} 項學校活動 🎒`,
    )
  }

  if (segments.length === 0) {
    return null
  }

  return {
    title: '🌙 家校小助手 · 黃昏 18:00 溫馨提醒',
    body: `🌙 放學提提你：${segments.join('｜')}`,
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS })
  }

  try {
    // 選用安全驗證：若設定了 CRON_SECRET，核對 Header (x-cron-secret 或 Authorization Bearer)
    const expectedSecret = Deno.env.get('CRON_SECRET')
    if (expectedSecret) {
      const providedSecret =
        req.headers.get('x-cron-secret') ??
        req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
      if (providedSecret !== expectedSecret) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: CORS_HEADERS,
        })
      }
    }

    const url = new URL(req.url)
    let slot = (url.searchParams.get('slot') ?? '') as ReminderSlot
    if (req.method === 'POST') {
      const body = (await req.json().catch(() => ({}))) as { slot?: string }
      if (body.slot === '0600' || body.slot === '1800') {
        slot = body.slot
      }
    }

    if (slot !== '0600' && slot !== '1800') {
      return new Response(
        JSON.stringify({
          error: '請傳入有效的 slot 參數：{ "slot": "0600" | "1800" }',
        }),
        { status: 400, headers: CORS_HEADERS },
      )
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY') ?? ''
    const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY') ?? ''
    const vapidSubject =
      Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@school-helper.hk'

    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(
        JSON.stringify({ error: '缺少 SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY' }),
        { status: 500, headers: CORS_HEADERS },
      )
    }

    if (!vapidPublicKey || !vapidPrivateKey) {
      return new Response(
        JSON.stringify({
          error:
            '尚未設定 VAPID_PUBLIC_KEY 或 VAPID_PRIVATE_KEY（請參閱 SETUP_PUSH.md）',
        }),
        { status: 500, headers: CORS_HEADERS },
      )
    }

    webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey)
    const supabase = createClient(supabaseUrl, serviceRoleKey)

    const todayHK = getHongKongDateISO(0)
    const tomorrowHK = getHongKongDateISO(1)
    const plus3DaysHK = getHongKongDateISO(3)

    // 1. 讀取已啟用對應時段 (enabled_0600 / enabled_1800) 的推播訂閱
    const slotColumn = slot === '0600' ? 'enabled_0600' : 'enabled_1800'
    const { data: subRows, error: subErr } = await supabase
      .from('push_subscriptions')
      .select(
        'id, user_id, endpoint, subscription_json, enabled_0600, enabled_1800',
      )
      .eq(slotColumn, true)

    if (subErr) throw subErr
    const subscribers = (subRows ?? []) as PushSubscriptionRow[]

    if (subscribers.length === 0) {
      return new Response(
        JSON.stringify({
          ok: true,
          slot,
          hkDate: todayHK,
          totalSubscribers: 0,
          sent: 0,
        }),
        { headers: CORS_HEADERS },
      )
    }

    // 2. 讀取訂閱家長的班級與小朋友姓名 (用於篩選所屬班級＋全校事項)
    const userIds = Array.from(new Set(subscribers.map((s) => s.user_id)))
    const { data: profileRows, error: profErr } = await supabase
      .from('profiles')
      .select('id, role, student_name, class_id')
      .in('id', userIds)
    if (profErr) throw profErr

    const profileById = new Map(
      ((profileRows ?? []) as ProfileRow[]).map((p) => [p.id, p]),
    )

    // 3. 依時段載入事項與香港天文台天氣
    let events: EventRow[] = []
    let hkoMorning: HkoMorningWeather | null = null

    if (slot === '0600') {
      const [hko, eventsRes] = await Promise.all([
        fetchHkoMorningWeather(),
        supabase
          .from('events')
          .select(
            'id, class_id, title, category, event_date, due_date, requires_upload',
          )
          .or(`due_date.eq.${todayHK},event_date.eq.${todayHK}`),
      ])
      if (eventsRes.error) throw eventsRes.error
      hkoMorning = hko
      events = (eventsRes.data ?? []) as EventRow[]
    } else {
      // 18:00：載入 (a) 聽日至未來 3 日內截止並需上傳的通告 + (b) 聽日嘅特別活動
      const [noticesRes, activitiesRes] = await Promise.all([
        supabase
          .from('events')
          .select(
            'id, class_id, title, category, event_date, due_date, requires_upload',
          )
          .eq('requires_upload', true)
          .gte('due_date', tomorrowHK)
          .lte('due_date', plus3DaysHK)
          .order('due_date', { ascending: true }),
        supabase
          .from('events')
          .select(
            'id, class_id, title, category, event_date, due_date, requires_upload',
          )
          .eq('category', 'activity')
          .eq('event_date', tomorrowHK),
      ])
      if (noticesRes.error) throw noticesRes.error
      if (activitiesRes.error) throw activitiesRes.error

      const merged = new Map<string, EventRow>()
      for (const row of (noticesRes.data ?? []) as EventRow[]) {
        merged.set(row.id, row)
      }
      for (const row of (activitiesRes.data ?? []) as EventRow[]) {
        merged.set(row.id, row)
      }
      events = Array.from(merged.values())
    }

    // 4. 查詢已提交紀錄，排除該家長已交妥的通告
    const uploadEventIds = events
      .filter((e) => e.requires_upload)
      .map((e) => e.id)
    let submissionRows: SubmissionRow[] = []

    if (uploadEventIds.length > 0) {
      const { data: subsData, error: subsErr } = await supabase
        .from('submissions')
        .select('event_id, parent_id')
        .in('event_id', uploadEventIds)
      if (subsErr) throw subsErr
      submissionRows = (subsData ?? []) as SubmissionRow[]
    }

    const submittedLookup = new Set(
      submissionRows.map((s) => `${s.event_id}::${s.parent_id}`),
    )

    // 5. 逐位訂閱家長發送個人化 Web Push
    let sent = 0
    let skipped = 0
    let removedStale = 0
    let failed = 0

    for (const subscriber of subscribers) {
      const pushSub = subscriber.subscription_json
      if (!pushSub?.endpoint || pushSub.previewOnly) {
        skipped++
        continue
      }

      const profile = profileById.get(subscriber.user_id)
      const userClassId = profile?.class_id ?? null

      // 只納入「全校適用 (class_id IS NULL)」或「家長小朋友所屬班級」事項
      const relevantEvents = events.filter(
        (e) =>
          e.class_id === null ||
          (userClassId !== null && e.class_id === userClassId),
      )

      let notification: { title: string; body: string } | null = null

      if (slot === '0600' && hkoMorning) {
        const todayPendingNotices = relevantEvents.filter(
          (e) =>
            e.requires_upload &&
            e.due_date === todayHK &&
            !submittedLookup.has(`${e.id}::${subscriber.user_id}`),
        )
        const todayActivities = relevantEvents.filter(
          (e) =>
            (e.category === 'activity' || e.category === 'holiday') &&
            (e.event_date === todayHK || e.due_date === todayHK),
        )

        notification = buildMorningNotification(
          hkoMorning,
          todayPendingNotices,
          todayActivities,
          profile?.student_name ?? null,
        )
      } else {
        const unsubmittedNotices = relevantEvents.filter(
          (e) =>
            e.requires_upload &&
            e.due_date !== null &&
            e.due_date >= tomorrowHK &&
            e.due_date <= plus3DaysHK &&
            !submittedLookup.has(`${e.id}::${subscriber.user_id}`),
        )
        const tomorrowPendingNotices = unsubmittedNotices.filter(
          (e) => e.due_date === tomorrowHK,
        )
        const later3DayPendingNotices = unsubmittedNotices.filter(
          (e) => e.due_date !== tomorrowHK,
        )
        const tomorrowActivities = relevantEvents.filter(
          (e) => e.category === 'activity' && e.event_date === tomorrowHK,
        )

        notification = buildEveningNotification(
          tomorrowPendingNotices,
          later3DayPendingNotices,
          tomorrowActivities,
        )
      }

      if (!notification) {
        skipped++
        continue
      }

      try {
        await webpush.sendNotification(
          pushSub,
          JSON.stringify({
            title: notification.title,
            body: notification.body,
            url: '/',
            tag: `hk-school-${slot}-${todayHK}`,
          }),
        )
        sent++
      } catch (pushErr) {
        const statusCode = (pushErr as { statusCode?: number })?.statusCode
        // 404 / 410 代表瀏覽器訂閱已失效，自動清理無效紀錄
        if (statusCode === 404 || statusCode === 410) {
          await supabase
            .from('push_subscriptions')
            .delete()
            .eq('id', subscriber.id)
          removedStale++
        } else {
          failed++
          console.error('Web Push 發送失敗:', subscriber.id, pushErr)
        }
      }
    }

    return new Response(
      JSON.stringify({
        ok: true,
        slot,
        hkDate: todayHK,
        totalSubscribers: subscribers.length,
        sent,
        skipped,
        removedStale,
        failed,
      }),
      { headers: CORS_HEADERS },
    )
  } catch (err) {
    console.error('daily-reminder error:', err)
    return new Response(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : 'Internal server error',
      }),
      { status: 500, headers: CORS_HEADERS },
    )
  }
})
