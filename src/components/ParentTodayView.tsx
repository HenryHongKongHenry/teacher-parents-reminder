import { CalendarClock, Paperclip } from 'lucide-react'
import type {
  EventItem,
  LiveWeatherData,
  SchoolClass,
  SubmissionRecord,
} from '../types'
import { getEventPrimaryDate } from '../types'
import {
  diffDaysFromToday,
  formatShortHKDate,
  getTodayISO,
} from '../utils/date'
import { PushReminderCard } from './PushReminderCard'
import { WeatherCard } from './WeatherCard'

interface ParentTodayViewProps {
  weather: LiveWeatherData | null
  isWeatherLoading: boolean
  onRefreshWeather: () => void
  userId: string
  currentClassId: string | null
  classById: Map<string, SchoolClass>
  onNotify: (message: string) => void
  events: EventItem[]
  parentSubmissions: SubmissionRecord[]
  onOpenUpload: (event: EventItem) => void
  onOpenAttachment: (event: EventItem) => void
  onGoToUploads: () => void
}

function formatDueCountdown(diff: number): string {
  if (diff < 0) return `已過期 ${Math.abs(diff)} 日`
  if (diff === 0) return '今日到期'
  return `仲有 ${diff} 日到期`
}

function formatEventCountdown(diff: number): string {
  if (diff === 0) return '今日！'
  if (diff === 1) return '聽日'
  return `仲有 ${diff} 日`
}

export function ParentTodayView({
  weather,
  isWeatherLoading,
  onRefreshWeather,
  userId,
  currentClassId,
  classById,
  onNotify,
  events,
  parentSubmissions,
  onOpenUpload,
  onOpenAttachment,
  onGoToUploads,
}: ParentTodayViewProps) {
  const todayISO = getTodayISO()
  const submissionByEventId = new Map(
    parentSubmissions.map((s) => [s.event_id, s]),
  )

  const currentClassName = currentClassId
    ? (classById.get(currentClassId)?.name ?? '本班')
    : '全校'

  // Parent sees 「全校適用」 (class_id === null) OR own class
  const visibleEvents = events.filter(
    (evt) => evt.class_id === null || evt.class_id === currentClassId,
  )

  // 1. 未交通告提醒區：未來 14 日內到期且此家長尚未提交的通告
  const urgentPendingNotices = visibleEvents
    .filter((evt) => {
      if (!evt.requires_upload) return false
      if (submissionByEventId.has(evt.id)) return false
      const targetDate = getEventPrimaryDate(evt)
      return diffDaysFromToday(targetDate, todayISO) <= 14
    })
    .sort((a, b) =>
      getEventPrimaryDate(a).localeCompare(getEventPrimaryDate(b)),
    )

  // 2. 就嚟到嘅活動：未來 14 日內嘅學校活動同假期倒數
  const upcomingActivitiesAndHolidays = visibleEvents
    .filter((evt) => {
      if (evt.category !== 'activity' && evt.category !== 'holiday') return false
      const diff = diffDaysFromToday(getEventPrimaryDate(evt), todayISO)
      return diff >= 0 && diff <= 14
    })
    .sort((a, b) =>
      getEventPrimaryDate(a).localeCompare(getEventPrimaryDate(b)),
    )

  return (
    <div className="grid grid-cols-1 gap-5 pb-4 lg:grid-cols-12 lg:items-start lg:gap-6">
      {/* 1. 可愛天氣與返學提示卡（電腦版左欄上方） */}
      <div className="lg:col-span-5">
        <WeatherCard
          weather={weather}
          isLoading={isWeatherLoading}
          onRefresh={onRefreshWeather}
        />
      </div>

      {/* 2. 未交通告提醒區（手機版緊接天氣；電腦版右欄獨立顯示） */}
      <section
        aria-labelledby="heading-urgent-notices"
        className="lg:col-span-7 lg:row-span-3"
      >
        <div className="mb-3 flex items-center justify-between">
          <h1
            id="heading-urgent-notices"
            className="flex items-center gap-1.5 text-[21px] font-black text-[#3B3028]"
          >
            <span aria-hidden="true">📮</span>
            未交通告提醒
          </h1>
          <span
            className={`rounded-full px-3.5 py-1 text-[14px] font-black ${
              urgentPendingNotices.length > 0
                ? 'bg-[#FFE8E8] text-[#D64545]'
                : 'bg-[#EFFBF5] text-[#2D7A5B]'
            }`}
          >
            {urgentPendingNotices.length > 0
              ? `${urgentPendingNotices.length} 份未交`
              : '🎉 全部交齊'}
          </span>
        </div>

        {urgentPendingNotices.length === 0 ? (
          <div className="rounded-3xl border-[1.5px] border-[#BFEBD7] bg-[#EFFBF5] p-6 text-center">
            <p className="text-[36px]" aria-hidden="true">
              🎉
            </p>
            <p className="mt-1.5 text-[19px] font-black text-[#2D7A5B]">
              未來 14 日通告全部交齊啦！
            </p>
            <p className="mt-1 text-[15px] font-medium text-[#468B6E]">
              好叻呀～可以去「我的上傳」睇返老師收妥狀態。
            </p>
            <button
              id="btn-view-submitted-records"
              type="button"
              onClick={onGoToUploads}
              className="mt-4 inline-flex min-h-[46px] items-center justify-center rounded-full bg-white px-6 py-2.5 text-[15px] font-black text-[#2D7A5B] shadow-xs transition active:scale-95"
            >
              睇返我的上傳
            </button>
          </div>
        ) : (
          <div className="space-y-3.5">
            {urgentPendingNotices.map((notice) => {
              const dueDate = getEventPrimaryDate(notice)
              const diff = diffDaysFromToday(dueDate, todayISO)
              const classLabel = notice.class_id
                ? (classById.get(notice.class_id)?.name ?? '本班')
                : '全校'

              return (
                <article
                  key={notice.id}
                  className="rounded-3xl border-[1.5px] border-[#FFD4D4] bg-white p-4.5 shadow-[0_8px_20px_-10px_rgba(255,122,122,0.3)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center rounded-full bg-[#FF7A7A] px-3 py-1 text-[13px] font-black text-white">
                        {formatDueCountdown(diff)}
                      </span>
                      <span className="rounded-full bg-[#FFF3D6] px-2.5 py-1 text-[12px] font-bold text-[#9C6500]">
                        {classLabel}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[14px] font-black text-[#D64545]">
                      <CalendarClock className="h-4 w-4" strokeWidth={2.4} />
                      {formatShortHKDate(dueDate)}
                    </span>
                  </div>

                  <h2 className="mt-3 text-[20px] leading-snug font-black text-[#3B3028]">
                    {notice.title}
                  </h2>

                  {notice.description && (
                    <p className="mt-1.5 text-[15px] leading-relaxed text-[#786B5E]">
                      {notice.description}
                    </p>
                  )}

                  {notice.attachment_url && (
                    <button
                      type="button"
                      onClick={() => onOpenAttachment(notice)}
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#EBF6FF] px-3.5 py-1.5 text-[13px] font-black text-[#1E75C9] transition active:scale-95"
                    >
                      <Paperclip className="h-3.5 w-3.5" />
                      睇老師附帶通告文件
                    </button>
                  )}

                  <button
                    id={`btn-upload-${notice.id}`}
                    type="button"
                    onClick={() => onOpenUpload(notice)}
                    className="mt-4 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full bg-[#FF7A7A] px-5 py-3 text-[17px] font-black text-white shadow-sm transition active:scale-95 hover:bg-[#F26666]"
                  >
                    📸 影相／上傳 PDF
                  </button>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* 3. 就嚟到嘅活動（電腦版左欄中段） */}
      <section aria-labelledby="heading-upcoming-events" className="lg:col-span-5">
        <div className="mb-3 flex items-center justify-between">
          <h2
            id="heading-upcoming-events"
            className="flex items-center gap-1.5 text-[20px] font-black text-[#3B3028]"
          >
            <span aria-hidden="true">🎈</span>
            就嚟到嘅活動
          </h2>
          <span className="rounded-full bg-[#FFF3D6] px-3 py-1 text-[13px] font-bold text-[#9C6500]">
            未來 14 日 · {currentClassName}
          </span>
        </div>

        {upcomingActivitiesAndHolidays.length === 0 ? (
          <div className="cute-card p-5 text-center text-[15px] font-medium text-[#786B5E]">
            未來 14 日暫時冇學校活動或假期 ☀️
          </div>
        ) : (
          <div className="space-y-3">
            {upcomingActivitiesAndHolidays.map((evt) => {
              const primaryDate = getEventPrimaryDate(evt)
              const diff = diffDaysFromToday(primaryDate, todayISO)
              const isHoliday = evt.category === 'holiday'
              const classLabel = evt.class_id
                ? classById.get(evt.class_id)?.name
                : null

              return (
                <article
                  key={evt.id}
                  className={`rounded-3xl border-[1.5px] bg-white p-4 shadow-[0_6px_18px_-8px_rgba(120,95,65,0.12)] ${
                    isHoliday ? 'border-[#FFE3A3]' : 'border-[#C6E4FF]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[12px] font-black ${
                            isHoliday
                              ? 'bg-[#FFF3D6] text-[#9C6500]'
                              : 'bg-[#EBF6FF] text-[#1E75C9]'
                          }`}
                        >
                          {isHoliday ? '☀️ 學校假期' : '🎈 學校活動'}
                        </span>
                        {classLabel && (
                          <span className="rounded-full bg-[#FFFDF7] px-2.5 py-0.5 text-[12px] font-bold text-[#786B5E] ring-1 ring-[#F3ECE1]">
                            {classLabel}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-2 text-[18px] leading-snug font-black text-[#3B3028]">
                        {evt.title}
                      </h3>

                      <p className="mt-1 text-[14px] font-bold text-[#786B5E]">
                        📅 {formatShortHKDate(primaryDate)}
                      </p>

                      {evt.description && (
                        <p className="mt-1 text-[15px] leading-relaxed text-[#786B5E]">
                          {evt.description}
                        </p>
                      )}
                    </div>

                    {/* Countdown Badge */}
                    <div
                      className={`flex shrink-0 flex-col items-center justify-center rounded-2xl px-3 py-2 text-center ${
                        isHoliday
                          ? 'bg-[#FFF3D6] text-[#9C6500]'
                          : 'bg-[#EBF6FF] text-[#1E75C9]'
                      }`}
                    >
                      <span className="text-[13px] font-black whitespace-nowrap">
                        {formatEventCountdown(diff)}
                      </span>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* 4. 每日定時推播開關（電腦版左欄下方） */}
      <div className="lg:col-span-5">
        <PushReminderCard
          userId={userId}
          onNotify={onNotify}
          autoPopupIosGuide
        />
      </div>
    </div>
  )
}
