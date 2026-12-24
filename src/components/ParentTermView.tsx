import {
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  List,
  Paperclip,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import type { EventItem, SchoolClass, SubmissionRecord } from '../types'
import { getEventPrimaryDate } from '../types'
import {
  formatISODate,
  formatMonthHeading,
  formatShortHKDate,
  getMonthKey,
  getTodayISO,
  parseISODate,
} from '../utils/date'

interface ParentTermViewProps {
  currentClassId: string | null
  classById: Map<string, SchoolClass>
  events: EventItem[]
  parentSubmissions: SubmissionRecord[]
  onOpenUpload: (event: EventItem) => void
  onOpenAttachment: (event: EventItem) => void
}

type TermCategory = 'notice' | 'activity' | 'holiday'

const WEEKDAY_HEADERS = ['日', '一', '二', '三', '四', '五', '六']

const TERM_CATEGORY_META: Record<
  TermCategory,
  { label: string; emoji: string; dotClass: string; pillClass: string }
> = {
  notice: {
    label: '通告截止',
    emoji: '📮',
    dotClass: 'bg-[#FF7A7A]', // 蜜桃粉
    pillClass: 'bg-[#FFF0F0] text-[#D64545]',
  },
  activity: {
    label: '學校活動',
    emoji: '🎈',
    dotClass: 'bg-[#5BB5FF]', // 天空藍
    pillClass: 'bg-[#EBF6FF] text-[#1E75C9]',
  },
  holiday: {
    label: '假期',
    emoji: '☀️',
    dotClass: 'bg-[#FFB830]', // 暖黃
    pillClass: 'bg-[#FFF3D6] text-[#9C6500]',
  },
}

export function ParentTermView({
  currentClassId,
  classById,
  events,
  parentSubmissions,
  onOpenUpload,
  onOpenAttachment,
}: ParentTermViewProps) {
  const todayISO = getTodayISO()
  const todayDate = parseISODate(todayISO)

  const [viewMode, setViewMode] = useState<'calendar' | 'timeline'>('calendar')
  const [categoryFilter, setCategoryFilter] = useState<'all' | TermCategory>('all')
  const [calYear, setCalYear] = useState(todayDate.getFullYear())
  const [calMonth, setCalMonth] = useState(todayDate.getMonth())
  const [selectedDateISO, setSelectedDateISO] = useState<string>(todayISO)

  const submissionByEventId = useMemo(
    () => new Map(parentSubmissions.map((s) => [s.event_id, s])),
    [parentSubmissions],
  )

  // Parent sees 「全校適用」 + own class; 【學期】 focuses on 通告截止 / 學校活動 / 假期 (行政資訊 lives in 【行政】Tab)
  const filteredEvents = useMemo(() => {
    return events
      .filter((evt) => evt.class_id === null || evt.class_id === currentClassId)
      .filter(
        (evt): evt is EventItem & { category: TermCategory } =>
          evt.category === 'notice' ||
          evt.category === 'activity' ||
          evt.category === 'holiday',
      )
      .filter((evt) => categoryFilter === 'all' || evt.category === categoryFilter)
      .sort((a, b) =>
        getEventPrimaryDate(a).localeCompare(getEventPrimaryDate(b)),
      )
  }, [events, currentClassId, categoryFilter])

  const groupedMonths = useMemo(() => {
    const groups = new Map<string, Array<EventItem & { category: TermCategory }>>()
    for (const evt of filteredEvents) {
      const key = getMonthKey(getEventPrimaryDate(evt))
      const existing = groups.get(key) ?? []
      existing.push(evt)
      groups.set(key, existing)
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b))
  }, [filteredEvents])

  const calendarDays = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1)
    const startWeekday = firstDay.getDay()
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate()

    const cells: Array<{ iso: string | null; dayNum: number | null }> = []
    for (let i = 0; i < startWeekday; i++) {
      cells.push({ iso: null, dayNum: null })
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = formatISODate(new Date(calYear, calMonth, day))
      cells.push({ iso, dayNum: day })
    }
    return cells
  }, [calYear, calMonth])

  const eventsByDate = useMemo(() => {
    const map = new Map<string, Array<EventItem & { category: TermCategory }>>()
    for (const evt of filteredEvents) {
      const dateStr = getEventPrimaryDate(evt)
      const list = map.get(dateStr) ?? []
      list.push(evt)
      map.set(dateStr, list)
    }
    return map
  }, [filteredEvents])

  const selectedDayEvents = eventsByDate.get(selectedDateISO) ?? []

  const shiftMonth = (delta: number) => {
    const next = new Date(calYear, calMonth + delta, 1)
    setCalYear(next.getFullYear())
    setCalMonth(next.getMonth())
  }

  const jumpToToday = () => {
    setCalYear(todayDate.getFullYear())
    setCalMonth(todayDate.getMonth())
    setSelectedDateISO(todayISO)
  }

  const renderEventCard = (evt: EventItem & { category: TermCategory }) => {
    const meta = TERM_CATEGORY_META[evt.category]
    const sub = submissionByEventId.get(evt.id)
    const primaryDate = getEventPrimaryDate(evt)
    const classLabel = evt.class_id ? classById.get(evt.class_id)?.name : null

    return (
      <article
        key={evt.id}
        className="cute-card p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[12px] font-black ${meta.pillClass}`}
            >
              {meta.emoji} {meta.label}
            </span>
            {classLabel && (
              <span className="rounded-full bg-[#FFFDF7] px-2.5 py-0.5 text-[12px] font-bold text-[#786B5E] ring-1 ring-[#F3ECE1]">
                {classLabel}
              </span>
            )}
          </div>

          <span className="text-[13px] font-bold text-[#786B5E]">
            {formatShortHKDate(primaryDate)}
          </span>
        </div>

        <h3 className="mt-2 text-[18px] leading-snug font-black text-[#3B3028]">
          {evt.title}
        </h3>

        {evt.description && (
          <p className="mt-1 text-[15px] leading-relaxed text-[#786B5E]">
            {evt.description}
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {evt.attachment_url && (
            <button
              type="button"
              onClick={() => onOpenAttachment(evt)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#EBF6FF] px-3.5 py-1.5 text-[13px] font-black text-[#1E75C9] transition active:scale-95"
            >
              <Paperclip className="h-3.5 w-3.5" />
              睇附件
            </button>
          )}

          {evt.requires_upload && !sub && (
            <button
              type="button"
              onClick={() => onOpenUpload(evt)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#FF7A7A] px-4 py-2 text-[14px] font-black text-white shadow-xs transition active:scale-95 hover:bg-[#F26666]"
            >
              📸 影相／上傳 PDF
            </button>
          )}

          {evt.requires_upload && sub && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[13px] font-black ${
                sub.status === 'verified'
                  ? 'bg-[#EFFBF5] text-[#2D7A5B]'
                  : 'bg-[#FFF3D6] text-[#9C6500]'
              }`}
            >
              {sub.status === 'verified' ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-[#52C498]" />
                  老師已收妥 ✅
                </>
              ) : (
                <>
                  <Clock className="h-4 w-4 text-[#D98800]" />
                  已提交（待老師確認）
                </>
              )}
            </span>
          )}
        </div>
      </article>
    )
  }

  return (
    <div className="space-y-4 pb-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[22px] font-black text-[#3B3028]">🗓️ 學期日程</h1>

        {/* 月曆視圖 / 學期時間軸清單 Switcher */}
        <div
          role="group"
          aria-label="切換學期日程視圖"
          className="flex items-center rounded-full border border-[#F3ECE1] bg-[#FFF3D6] p-1"
        >
          <button
            id="btn-term-calendar-view"
            type="button"
            onClick={() => setViewMode('calendar')}
            className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-black whitespace-nowrap transition active:scale-95 ${
              viewMode === 'calendar'
                ? 'bg-white text-[#3B3028] shadow-xs'
                : 'text-[#786B5E]'
            }`}
          >
            <CalendarIcon className="h-4 w-4" strokeWidth={2.4} />
            月曆視圖
          </button>
          <button
            id="btn-term-list-view"
            type="button"
            onClick={() => setViewMode('timeline')}
            className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-black whitespace-nowrap transition active:scale-95 ${
              viewMode === 'timeline'
                ? 'bg-white text-[#3B3028] shadow-xs'
                : 'text-[#786B5E]'
            }`}
          >
            <List className="h-4 w-4" strokeWidth={2.4} />
            時間軸清單
          </button>
        </div>
      </div>

      {/* 3-Color Dot Legend & Filter Chips */}
      <div className="flex flex-wrap items-center gap-1.5 pb-0.5">
        <button
          type="button"
          onClick={() => setCategoryFilter('all')}
          className={`shrink-0 rounded-full px-3 py-1.5 text-[13px] font-black whitespace-nowrap transition active:scale-95 ${
            categoryFilter === 'all'
              ? 'bg-[#3B3028] text-white'
              : 'border border-[#F3ECE1] bg-white text-[#786B5E]'
          }`}
        >
          全部
        </button>
        {(['notice', 'activity', 'holiday'] as TermCategory[]).map((cat) => {
          const meta = TERM_CATEGORY_META[cat]
          const active = categoryFilter === cat
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-black whitespace-nowrap transition active:scale-95 ${
                active
                  ? 'bg-[#3B3028] text-white'
                  : 'border border-[#F3ECE1] bg-white text-[#3B3028]'
              }`}
            >
              <span className={`h-2.5 w-2.5 rounded-full ${meta.dotClass}`} />
              {meta.label}
            </button>
          )
        })}
      </div>

      {viewMode === 'calendar' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start lg:gap-6">
          <div className="cute-card p-4 lg:col-span-7 lg:p-6">
            <div className="mb-4 flex items-center justify-between">
              <button
                id="btn-cal-prev"
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="上個月"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FFF3D6] text-[#3B3028] transition active:scale-95"
              >
                <ChevronLeft className="h-5 w-5" strokeWidth={2.5} />
              </button>

              <div className="flex items-center gap-2">
                <h2 className="text-[19px] font-black text-[#3B3028]">
                  {formatMonthHeading(calYear, calMonth)}
                </h2>
                <button
                  type="button"
                  onClick={jumpToToday}
                  className="rounded-full bg-[#EBF6FF] px-3 py-1 text-[13px] font-black text-[#1E75C9] transition active:scale-95"
                >
                  今日
                </button>
              </div>

              <button
                id="btn-cal-next"
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="下個月"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FFF3D6] text-[#3B3028] transition active:scale-95"
              >
                <ChevronRight className="h-5 w-5" strokeWidth={2.5} />
              </button>
            </div>

            <div className="mb-1.5 grid grid-cols-7 text-center">
              {WEEKDAY_HEADERS.map((day, idx) => (
                <div
                  key={day}
                  className={`py-1 text-[13px] font-bold ${
                    idx === 0 || idx === 6 ? 'text-[#FF7A7A]' : 'text-[#786B5E]'
                  }`}
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 lg:gap-1.5">
              {calendarDays.map((cell, idx) => {
                if (!cell.iso || cell.dayNum === null) {
                  return <div key={`empty-${idx}`} className="h-12 lg:h-14" />
                }

                const dayEvts = eventsByDate.get(cell.iso) ?? []
                const uniqueCats = Array.from(new Set(dayEvts.map((i) => i.category)))
                const isSelected = cell.iso === selectedDateISO
                const isToday = cell.iso === todayISO

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDateISO(cell.iso!)}
                    className={`flex h-12 flex-col items-center justify-center rounded-2xl transition active:scale-95 lg:h-14 ${
                      isSelected
                        ? 'bg-[#3B3028] text-white shadow-xs'
                        : isToday
                          ? 'bg-[#FFF3D6] font-black text-[#9C6500]'
                          : 'text-[#3B3028] hover:bg-[#FFFDF7]'
                    }`}
                  >
                    <span className="text-[15px] leading-none font-black lg:text-[16px]">
                      {cell.dayNum}
                    </span>
                    <div className="mt-1.5 flex h-2 items-center gap-0.5">
                      {uniqueCats.map((cat) => (
                        <span
                          key={cat}
                          className={`h-2 w-2 rounded-full ${TERM_CATEGORY_META[cat].dotClass}`}
                        />
                      ))}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Selected Date Details (Desktop right sticky panel) */}
          <section
            aria-label="已選日期詳情"
            className="lg:sticky lg:top-6 lg:col-span-5"
          >
            <h3 className="mb-2.5 px-1 text-[17px] font-black text-[#3B3028]">
              📌 {formatShortHKDate(selectedDateISO)} 詳情
            </h3>
            {selectedDayEvents.length === 0 ? (
              <div className="cute-card p-6 text-center text-[15px] font-medium text-[#786B5E]">
                呢一日暫時冇通告截止、學校活動或假期 ☀️
              </div>
            ) : (
              <div className="space-y-3">{selectedDayEvents.map(renderEventCard)}</div>
            )}
          </section>
        </div>
      ) : (
        /* 學期時間軸清單 (Vertical Storybook Timeline) */
        <div className="space-y-6">
          {groupedMonths.map(([monthKey, monthEvents]) => {
            const [y, m] = monthKey.split('-').map(Number)
            return (
              <section key={monthKey} aria-label={formatMonthHeading(y, m - 1)}>
                <div className="mb-3 flex items-center justify-between px-1">
                  <h2 className="text-[18px] font-black text-[#9C6500]">
                    {formatMonthHeading(y, m - 1)}
                  </h2>
                  <span className="rounded-full bg-[#FFF3D6] px-2.5 py-0.5 text-[12px] font-bold text-[#9C6500]">
                    {monthEvents.length} 項
                  </span>
                </div>

                <div className="relative space-y-3.5 pl-5 before:absolute before:top-3 before:bottom-3 before:left-[7px] before:w-[3px] before:rounded-full before:bg-[#F3ECE1]">
                  {monthEvents.map((evt) => {
                    const meta = TERM_CATEGORY_META[evt.category]
                    return (
                      <div key={evt.id} className="relative">
                        <span
                          className={`absolute top-5 -left-5 h-4 w-4 rounded-full ring-4 ring-[#FFFDF7] ${meta.dotClass}`}
                        />
                        {renderEventCard(evt)}
                      </div>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
