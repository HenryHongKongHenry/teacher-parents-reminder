import type {
  LiveWeatherData,
  ParentWeatherTip,
  WeatherAlertBanner,
} from '../types'

export const HKO_ENDPOINTS = {
  rhrread:
    'https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=rhrread&lang=tc',
  flw: 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=flw&lang=tc',
  warnsum:
    'https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=warnsum&lang=tc',
} as const

// Raw HKO Open Data response shapes (defensive / partial)
export interface HkoRhrreadResponse {
  rainfall?: {
    data?: Array<{
      unit?: string
      place?: string
      max?: number
      min?: number
      main?: string
    }>
    startTime?: string
    endTime?: string
  }
  icon?: number[]
  temperature?: {
    data?: Array<{
      place?: string
      value?: number
      unit?: string
    }>
    recordTime?: string
  }
  humidity?: {
    data?: Array<{
      place?: string
      value?: number
      unit?: string
    }>
  }
  updateTime?: string
}

export interface HkoFlwResponse {
  generalSituation?: string
  tcInfo?: string
  forecastPeriod?: string
  forecastDesc?: string
  outlook?: string
  updateTime?: string
}

export interface HkoWarningEntry {
  name?: string
  code?: string
  type?: string
  actionCode?: string
  issueTime?: string
  updateTime?: string
}

export type HkoWarnsumResponse = Record<string, HkoWarningEntry>

const HKO_ICON_LABELS: Record<number, string> = {
  50: '陽光充沛',
  51: '間有陽光',
  52: '短暫陽光',
  53: '間有陽光及幾陣驟雨',
  54: '短暫陽光有驟雨',
  60: '多雲',
  61: '密雲',
  62: '微雨',
  63: '有雨',
  64: '大雨',
  65: '雷暴',
  70: '天色良好',
  71: '天色良好',
  72: '天色良好',
  73: '天色良好',
  74: '天色良好',
  75: '天色良好',
  76: '大致多雲',
  77: '天色大致良好',
  80: '大風',
  81: '乾燥',
  82: '潮濕',
  83: '霧',
  84: '薄霧',
  85: '煙霞',
  90: '天氣炎熱',
  91: '天氣溫暖',
  92: '天氣清涼',
  93: '天氣寒冷',
}

const RAINY_ICON_CODES = new Set([53, 54, 62, 63, 64, 65])

const RAIN_SIGNAL_NAMES: Record<string, { label: string; severity: 'red' | 'orange' }> = {
  WRAINA: { label: '黃色暴雨警告信號', severity: 'orange' },
  WRAINR: { label: '紅色暴雨警告信號', severity: 'red' },
  WRAINB: { label: '黑色暴雨警告信號', severity: 'red' },
}

const TC_SEVERE_CODES: Record<string, { label: string; severity: 'red' | 'orange' }> = {
  TC3: { label: '三號強風信號', severity: 'orange' },
  TC8NE: { label: '八號東北烈風或暴風信號', severity: 'red' },
  TC8SE: { label: '八號東南烈風或暴風信號', severity: 'red' },
  TC8NW: { label: '八號西北烈風或暴風信號', severity: 'red' },
  TC8SW: { label: '八號西南烈風或暴風信號', severity: 'red' },
  TC8: { label: '八號烈風或暴風信號', severity: 'red' },
  TC9: { label: '九號烈風或暴風風力增強信號', severity: 'red' },
  TC10: { label: '十號颶風信號', severity: 'red' },
}

export function createFallbackWeather(reason?: string): LiveWeatherData {
  return {
    currentTempC: 19,
    highTempC: 21,
    lowTempC: 16,
    shortDesc: '多雲，局部地區有微雨',
    stationName: '香港天文台',
    maxRainfallMm: 0,
    iconCode: 60,
    updatedAtLabel: null,
    severeAlert: null,
    tips: [
      {
        id: 'fallback-tip',
        kind: 'mild',
        text: '未能讀取實時天氣，出門前請再留意天氣變化及校方通知',
      },
    ],
    isFallback: true,
    fallbackReason: reason ?? '暫時無法連接香港天文台數據，現顯示預設參考資訊。',
  }
}

function formatHkoTime(iso?: string): string | null {
  if (!iso) return null
  const match = iso.match(/T(\d{2}:\d{2})/)
  if (match) return match[1]
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return null
  return `${String(parsed.getHours()).padStart(2, '0')}:${String(parsed.getMinutes()).padStart(2, '0')}`
}

/**
 * Extract today's high and low temperatures from HKO Traditional Chinese forecast text.
 */
export function extractHighLowTemps(
  forecastDesc?: string,
  outlook?: string,
): { high: number | null; low: number | null } {
  const text = forecastDesc ?? ''
  let high: number | null = null
  let low: number | null = null

  // Pattern 1: "氣溫介乎16至21度" or "介乎16至21度"
  const rangeMatch = text.match(/介乎\s*(\d{1,2})\s*至\s*(\d{1,2})\s*度/)
  if (rangeMatch) {
    const a = Number(rangeMatch[1])
    const b = Number(rangeMatch[2])
    low = Math.min(a, b)
    high = Math.max(a, b)
  }

  // Pattern 2: "最高氣溫約21度" / "最高約21度"
  const highMatch = text.match(/最高(?:氣溫)?(?:約|為)?\s*(\d{1,2})\s*度/)
  if (highMatch) {
    high = Number(highMatch[1])
  }

  // Pattern 3: "最低氣溫約16度" / "最低約16度"
  const lowMatch = text.match(/最低(?:氣溫)?(?:約|為)?\s*(\d{1,2})\s*度/)
  if (lowMatch) {
    low = Number(lowMatch[1])
  }

  // Fallback to outlook range only if one bound is still missing
  if ((high === null || low === null) && outlook) {
    const outlookRange = outlook.match(/介乎\s*(\d{1,2})\s*至\s*(\d{1,2})\s*度/)
    if (outlookRange) {
      const a = Number(outlookRange[1])
      const b = Number(outlookRange[2])
      if (low === null) low = Math.min(a, b)
      if (high === null) high = Math.max(a, b)
    }
  }

  return { high, low }
}

/**
 * Produce a short, parent-friendly weather summary from HKO forecastDesc or icon code.
 */
export function extractShortDescription(
  forecastDesc?: string,
  iconCode?: number | null,
): string {
  if (forecastDesc) {
    const firstSentence = forecastDesc
      .split('。')
      .map((s) => s.trim())
      .find((s) => s.length > 0 && !s.startsWith('吹') && !s.startsWith('展望'))

    if (firstSentence) {
      // Remove trailing temperature clause if merged into the first sentence
      const cleaned = firstSentence
        .replace(/[，,]?\s*(?:日間)?(?:最高|最低)?氣溫.*$/, '')
        .trim()
      if (cleaned.length >= 2) {
        return cleaned.length > 26 ? `${cleaned.slice(0, 26)}…` : cleaned
      }
      return firstSentence.length > 26
        ? `${firstSentence.slice(0, 26)}…`
        : firstSentence
    }
  }

  if (iconCode != null && HKO_ICON_LABELS[iconCode]) {
    return HKO_ICON_LABELS[iconCode]
  }
  return '多雲'
}

/**
 * Detect severe weather warnings (Amber/Red/Black Rainstorm or Typhoon T3 / T8+) from HKO warnsum.
 */
export function detectSevereAlert(
  warnsum?: HkoWarnsumResponse | null,
): WeatherAlertBanner | null {
  if (!warnsum || typeof warnsum !== 'object') return null

  const activeSignals: Array<{
    priority: number
    severity: 'red' | 'orange'
    label: string
    edbReminder: string
  }> = []

  // Check Tropical Cyclone signal (T3, T8 or above)
  const tc = warnsum.WTCSGNL
  if (tc && tc.actionCode !== 'CANCEL') {
    const code = (tc.code ?? '').toUpperCase()
    const matchedTc = TC_SEVERE_CODES[code]
    if (matchedTc) {
      const label = tc.type && tc.type.includes('號') ? tc.type : matchedTc.label
      const isT8Plus = matchedTc.severity === 'red'
      activeSignals.push({
        priority: isT8Plus ? 100 : 70,
        severity: matchedTc.severity,
        label,
        edbReminder: isT8Plus
          ? '八號或以上風球生效，請密切留意教育局最新停課安排。'
          : '三號強風信號生效，請留意教育局停課及返學安排。',
      })
    }
  }

  // Check Rainstorm warning (Amber / Red / Black)
  const rain = warnsum.WRAIN
  if (rain && rain.actionCode !== 'CANCEL') {
    const code = (rain.code ?? '').toUpperCase()
    const matchedRain = RAIN_SIGNAL_NAMES[code]
    if (matchedRain) {
      const priority = code === 'WRAINB' ? 95 : code === 'WRAINR' ? 90 : 65
      activeSignals.push({
        priority,
        severity: matchedRain.severity,
        label: matchedRain.label,
        edbReminder:
          matchedRain.severity === 'red'
            ? '紅／黑雨警告生效，請密切留意教育局停課安排及確保安全。'
            : '黃色暴雨警告生效，請留意教育局公布並注意返學路面安全。',
      })
    }
  }

  if (activeSignals.length === 0) return null

  // Sort by highest severity/priority first
  activeSignals.sort((a, b) => b.priority - a.priority)

  const highest = activeSignals[0]
  const combinedNames = activeSignals.map((s) => s.label).join(' · ')

  return {
    severity: highest.severity,
    signalName: combinedNames,
    edbReminder: highest.edbReminder,
  }
}

function hasRainOrThunderstormForecast(
  forecastDesc?: string,
  iconCode?: number | null,
): boolean {
  if (iconCode != null && RAINY_ICON_CODES.has(iconCode)) {
    return true
  }
  if (!forecastDesc) return false
  // Match HKO rain/shower/thunderstorm terms while avoiding negated phrasing
  const sanitized = forecastDesc.replace(/(?:不大可能|不會|無)有?雨/g, '')
  return /(驟雨|雷暴|微雨|有雨|大雨|暴雨|陣雨)/.test(sanitized)
}

/**
 * Pure transformer: converts raw HKO rhrread + flw + warnsum payloads into parent-ready weather card data.
 */
export function transformHkoWeather(
  rhrread: HkoRhrreadResponse | null,
  flw: HkoFlwResponse | null,
  warnsum: HkoWarnsumResponse | null,
): LiveWeatherData {
  // 1. Current temperature (prefer 香港天文台 station)
  const tempReadings = (rhrread?.temperature?.data ?? []).filter(
    (d): d is { place: string; value: number; unit?: string } =>
      typeof d.value === 'number' && !Number.isNaN(d.value),
  )

  const hkoStation =
    tempReadings.find((d) => d.place === '香港天文台') ??
    tempReadings.find((d) => d.place?.includes('九龍')) ??
    tempReadings[0]

  const currentTempC = hkoStation ? hkoStation.value : null
  const stationName = hkoStation?.place ?? '香港天文台'

  // 2. Max rainfall across Hong Kong districts
  const validRainfall = (rhrread?.rainfall?.data ?? []).filter(
    (r) => r.main !== 'TRUE' && typeof r.max === 'number' && !Number.isNaN(r.max),
  )
  const maxRainfallMm = validRainfall.reduce(
    (maxVal, r) => Math.max(maxVal, r.max ?? 0),
    0,
  )

  // 3. Weather icon & short description
  const iconCode = Array.isArray(rhrread?.icon) && typeof rhrread.icon[0] === 'number'
    ? rhrread.icon[0]
    : null
  const shortDesc = extractShortDescription(flw?.forecastDesc, iconCode)

  // 4. Today's High / Low temperatures from flw (with gentle fallback to station spread)
  let { high: highTempC, low: lowTempC } = extractHighLowTemps(
    flw?.forecastDesc,
    flw?.outlook,
  )

  if (currentTempC !== null) {
    if (highTempC !== null && currentTempC > highTempC) {
      highTempC = currentTempC
    }
    if (lowTempC !== null && currentTempC < lowTempC) {
      lowTempC = currentTempC
    }
  }

  // If flw only provided one bound, fill the other gracefully using current station readings
  if ((highTempC === null || lowTempC === null) && tempReadings.length > 0) {
    const values = tempReadings.map((t) => t.value)
    if (highTempC === null) highTempC = Math.max(...values)
    if (lowTempC === null) lowTempC = Math.min(...values)
  }

  // 5. Rule 1: Severe warning alert (Amber/Red/Black Rain or T3/T8+)
  const severeAlert = detectSevereAlert(warnsum)

  // 6. Rules 2 & 3: Parent school-commute tip tags
  const tips: ParentWeatherTip[] = []

  const isRainy =
    maxRainfallMm > 0 ||
    hasRainOrThunderstormForecast(flw?.forecastDesc, iconCode) ||
    Boolean(warnsum?.WRAIN && warnsum.WRAIN.actionCode !== 'CANCEL')

  if (isRainy) {
    tips.push({
      id: 'tip-rain',
      kind: 'rain',
      text: '記得帶遮同後備衫',
    })
  }

  const isCold =
    (currentTempC !== null && currentTempC <= 16) ||
    (lowTempC !== null && lowTempC <= 16)

  const isHot =
    (currentTempC !== null && currentTempC >= 31) ||
    (highTempC !== null && highTempC >= 31)

  if (isCold) {
    tips.push({
      id: 'tip-cold',
      kind: 'cold',
      text: '天氣凍記得著多件衫',
    })
  } else if (isHot) {
    tips.push({
      id: 'tip-hot',
      kind: 'hot',
      text: '天氣熱記得帶夠水',
    })
  }

  if (tips.length === 0 && !severeAlert) {
    tips.push({
      id: 'tip-mild',
      kind: 'mild',
      text: '天氣大致平穩，如常返學',
    })
  }

  const updatedAtLabel =
    formatHkoTime(rhrread?.updateTime) ??
    formatHkoTime(flw?.updateTime) ??
    null

  return {
    currentTempC,
    highTempC,
    lowTempC,
    shortDesc,
    stationName,
    maxRainfallMm,
    iconCode,
    updatedAtLabel,
    severeAlert,
    tips,
    isFallback: false,
  }
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 8000): Promise<T> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) {
      throw new Error(`HKO HTTP ${response.status}`)
    }
    return (await response.json()) as T
  } finally {
    window.clearTimeout(timer)
  }
}

/**
 * Fetches all 3 official HKO Open Data endpoints in parallel with graceful degradation.
 */
export async function fetchHkoLiveWeather(): Promise<LiveWeatherData> {
  const [rhrreadRes, flwRes, warnsumRes] = await Promise.allSettled([
    fetchJsonWithTimeout<HkoRhrreadResponse>(HKO_ENDPOINTS.rhrread),
    fetchJsonWithTimeout<HkoFlwResponse>(HKO_ENDPOINTS.flw),
    fetchJsonWithTimeout<HkoWarnsumResponse>(HKO_ENDPOINTS.warnsum),
  ])

  const rhrread = rhrreadRes.status === 'fulfilled' ? rhrreadRes.value : null
  const flw = flwRes.status === 'fulfilled' ? flwRes.value : null
  const warnsum = warnsumRes.status === 'fulfilled' ? warnsumRes.value : null

  // If both core weather endpoints failed, degrade gracefully to fallback card
  if (!rhrread && !flw) {
    return createFallbackWeather('未能連接天文台實時資料')
  }

  return transformHkoWeather(rhrread, flw, warnsum)
}
