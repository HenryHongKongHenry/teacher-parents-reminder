import {
  AlertTriangle,
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSun,
  RefreshCw,
  Sun,
  WifiOff,
  Wind,
} from 'lucide-react'
import type { LiveWeatherData, ParentWeatherTip } from '../types'
import { formatShortHKDate, getTodayISO } from '../utils/date'

interface WeatherCardProps {
  weather: LiveWeatherData | null
  isLoading: boolean
  onRefresh: () => void
}

function WeatherGlyph({ iconCode }: { iconCode: number | null }) {
  if (iconCode === 65) {
    return <CloudLightning className="h-9 w-9 text-white" strokeWidth={2.1} />
  }
  if (iconCode !== null && [53, 54, 62, 63, 64].includes(iconCode)) {
    return <CloudRain className="h-9 w-9 text-white" strokeWidth={2.1} />
  }
  if (iconCode === 50 || iconCode === 90) {
    return <Sun className="h-9 w-9 text-[#FFF3D6]" strokeWidth={2.2} />
  }
  if (iconCode === 51 || iconCode === 52) {
    return <CloudSun className="h-9 w-9 text-white" strokeWidth={2.1} />
  }
  if (iconCode === 80) {
    return <Wind className="h-9 w-9 text-white" strokeWidth={2.1} />
  }
  return <Cloud className="h-9 w-9 text-white" strokeWidth={2.1} />
}

function TipBadge({ tip }: { tip: ParentWeatherTip }) {
  const styleMap: Record<ParentWeatherTip['kind'], { bg: string; emoji: string }> = {
    rain: { bg: 'bg-white/25 text-white border border-white/30', emoji: '☔' },
    cold: { bg: 'bg-[#FFF3D6] text-[#7A4F00]', emoji: '🧥' },
    hot: { bg: 'bg-[#FFE8E8] text-[#B83B3B]', emoji: '🥤' },
    mild: { bg: 'bg-white/25 text-white border border-white/25', emoji: '🌤️' },
  }

  const config = styleMap[tip.kind]

  return (
    <div
      className={`flex items-start gap-2 rounded-2xl px-3.5 py-2.5 text-[15px] leading-snug font-bold ${config.bg}`}
    >
      <span className="text-[17px] leading-none" aria-hidden="true">
        {config.emoji}
      </span>
      <span>{tip.text}</span>
    </div>
  )
}

export function WeatherCard({ weather, isLoading, onRefresh }: WeatherCardProps) {
  const todayISO = getTodayISO()

  if (isLoading && !weather) {
    return (
      <section aria-label="今日天氣與返學提示">
        <div className="overflow-hidden rounded-3xl bg-linear-to-br from-[#5BB5FF] via-[#4BA6F5] to-[#3B95EA] p-5 text-white shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[14px] font-bold text-white/90">
              🌤️ {formatShortHKDate(todayISO)} · 香港天文台
            </p>
            <RefreshCw className="h-4.5 w-4.5 animate-spin text-white" />
          </div>
          <div className="mt-4 flex items-center gap-3">
            <div className="h-12 w-20 animate-pulse rounded-2xl bg-white/25" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-36 animate-pulse rounded-lg bg-white/25" />
              <div className="h-3.5 w-24 animate-pulse rounded-lg bg-white/20" />
            </div>
          </div>
          <p className="mt-4 text-[15px] font-bold text-white/90">
            正在讀取天文台最新天氣呀…
          </p>
        </div>
      </section>
    )
  }

  if (!weather) return null

  const alert = weather.severeAlert
  const hasHighLow = weather.lowTempC !== null && weather.highTempC !== null

  return (
    <section aria-label="今日天氣與返學提示">
      <div className="overflow-hidden rounded-3xl bg-linear-to-br from-[#5BB5FF] via-[#48A5F4] to-[#3591E6] text-white shadow-[0_10px_25px_-10px_rgba(59,149,234,0.45)]">
        {/* Rule 1: Severe Rainstorm / Typhoon Warning Strip */}
        {alert && (
          <div
            id="weather-severe-alert-banner"
            role="alert"
            className={`px-4 py-3.5 ${
              alert.severity === 'red' ? 'bg-[#FF5C5C]' : 'bg-[#FF922B]'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-6 w-6 shrink-0 text-white"
                strokeWidth={2.6}
              />
              <div className="min-w-0">
                <p className="text-[16px] leading-snug font-black text-white">
                  {alert.signalName}
                </p>
                <p className="mt-0.5 text-[14px] leading-snug font-bold text-white/95">
                  {alert.edbReminder}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-[14px] font-bold text-white/95">
              📅 {formatShortHKDate(todayISO)} ·{' '}
              {weather.isFallback ? '天文台離線參考' : weather.stationName}
            </p>
            <button
              id="btn-refresh-weather"
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              aria-label="更新天文台天氣"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/25 px-3 py-1 text-[13px] font-bold text-white transition active:scale-95 hover:bg-white/35 disabled:opacity-70"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
                strokeWidth={2.5}
              />
              {weather.updatedAtLabel ? `${weather.updatedAtLabel} 更新` : '更新'}
            </button>
          </div>

          <div className="mt-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-baseline gap-2.5">
                <span
                  id="weather-current-temp"
                  className="text-[48px] leading-none font-black tracking-tight"
                >
                  {weather.currentTempC !== null ? `${weather.currentTempC}°` : '--°'}
                </span>
                <div className="min-w-0">
                  {hasHighLow ? (
                    <p
                      id="weather-high-low"
                      className="text-[15px] font-black text-white"
                    >
                      今日 {weather.lowTempC}° – {weather.highTempC}°
                    </p>
                  ) : weather.highTempC !== null ? (
                    <p
                      id="weather-high-low"
                      className="text-[15px] font-black text-white"
                    >
                      今日最高約 {weather.highTempC}°
                    </p>
                  ) : null}

                  <p
                    id="weather-short-desc"
                    className="mt-0.5 text-[15px] leading-snug font-bold text-white/95"
                  >
                    {weather.shortDesc}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex h-15 w-15 shrink-0 items-center justify-center rounded-3xl bg-white/20 backdrop-blur-xs">
              <WeatherGlyph iconCode={weather.iconCode} />
            </div>
          </div>

          {weather.tips.length > 0 && (
            <div className="mt-4 space-y-2" aria-label="家長返學提示標籤">
              {weather.tips.map((tip) => (
                <TipBadge key={tip.id} tip={tip} />
              ))}
            </div>
          )}

          {weather.isFallback && (
            <div
              id="weather-fallback-notice"
              className="mt-3 flex items-center justify-between gap-2 rounded-full bg-[#FFF3D6] py-1.5 pr-1.5 pl-3.5 text-[#8A5A00]"
            >
              <div className="flex min-w-0 items-center gap-1.5 text-[13px] font-bold">
                <WifiOff className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  {weather.fallbackReason ?? '未能連接天文台實時資料'}
                </span>
              </div>
              <button
                type="button"
                onClick={onRefresh}
                className="shrink-0 rounded-full bg-[#FFB830] px-3.5 py-1 text-[13px] font-black text-[#3B3028] transition active:scale-95"
              >
                重試
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
