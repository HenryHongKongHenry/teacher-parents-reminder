import { Check, MapPin, Paperclip, Phone, Pin } from 'lucide-react'
import type { EventItem, SchoolClass, SchoolSettings } from '../types'
import { getEventPrimaryDate } from '../types'
import { formatShortHKDate } from '../utils/date'

interface ParentAdminViewProps {
  schoolSettings: SchoolSettings
  currentClassId: string | null
  classById: Map<string, SchoolClass>
  events: EventItem[]
  onOpenAttachment: (event: EventItem) => void
  onToggleRead: (eventId: string) => void
}

export function ParentAdminView({
  schoolSettings,
  currentClassId,
  classById,
  events,
  onOpenAttachment,
  onToggleRead,
}: ParentAdminViewProps) {
  // Filter admin notices for 「全校適用」 or parent's class; pinned items always first
  const adminNotices = events
    .filter(
      (evt) =>
        evt.category === 'admin' &&
        (evt.class_id === null || evt.class_id === currentClassId),
    )
    .sort((a, b) => {
      if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1
      return getEventPrimaryDate(b).localeCompare(getEventPrimaryDate(a))
    })

  const cleanPhoneHref = schoolSettings.contact_phone.replace(/\s+/g, '')

  return (
    <div className="space-y-5 pb-4">
      <h1 className="text-[22px] font-black text-[#3B3028]">📌 學校行政資訊</h1>

      {/* 頂部學校電話（一鍵 tel: 撥號）與學校地址卡片 */}
      <section aria-label="學校聯絡資料">
        <div className="overflow-hidden rounded-3xl border-[1.5px] border-[#DFD2FD] bg-linear-to-br from-[#F7F3FF] via-[#FFFFFF] to-[#FFFDF7] p-5 shadow-[0_8px_22px_-10px_rgba(167,139,250,0.35)]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#A78BFA] px-3 py-1 text-[12px] font-black text-white">
                🏫 校務聯絡
              </span>
              <h2 className="mt-2 text-[20px] font-black text-[#3B3028]">
                {schoolSettings.school_name}
              </h2>
              {schoolSettings.school_subtitle && (
                <p className="mt-0.5 text-[14px] font-bold text-[#786B5E]">
                  {schoolSettings.school_subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            {schoolSettings.contact_phone && (
              <a
                id="btn-call-school"
                href={`tel:${cleanPhoneHref}`}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-[#A78BFA] px-5 py-2.5 text-[16px] font-black text-white shadow-xs transition active:scale-95 hover:bg-[#9370F7]"
              >
                <Phone className="h-5 w-5" strokeWidth={2.5} />
                一鍵致電學校：{schoolSettings.contact_phone}
              </a>
            )}

            {schoolSettings.school_address && (
              <div className="flex items-start gap-2 rounded-2xl border border-[#EFE7FF] bg-white px-3.5 py-2.5 text-[15px] font-bold text-[#3B3028]">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#A78BFA]" />
                <span>{schoolSettings.school_address}</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 所有行政資訊（置頂放最上） */}
      <section aria-labelledby="heading-admin-list" className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2
            id="heading-admin-list"
            className="text-[19px] font-black text-[#3B3028]"
          >
            📣 行政通告與須知（{adminNotices.length}）
          </h2>
        </div>

        {adminNotices.length === 0 ? (
          <div className="cute-card p-8 text-center">
            <p className="text-[36px]" aria-hidden="true">
              ✨
            </p>
            <p className="mt-2 text-[17px] font-black text-[#3B3028]">
              暫時未有行政資訊公布
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {adminNotices.map((evt) => {
              const classLabel = evt.class_id
                ? (classById.get(evt.class_id)?.name ?? '本班')
                : '全校適用'
              return (
                <article
                  key={evt.id}
                  className={`rounded-3xl border-[1.5px] p-4.5 shadow-[0_6px_18px_-8px_rgba(120,95,65,0.12)] ${
                    evt.is_pinned
                      ? 'border-[#D5C3FC] bg-[#FAF7FF]'
                      : 'border-[#F3ECE1] bg-white'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {evt.is_pinned ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#A78BFA] px-3 py-0.5 text-[12px] font-black text-white">
                          <Pin className="h-3 w-3" />
                          置頂行政
                        </span>
                      ) : (
                        <span className="rounded-full bg-[#F5F0FF] px-2.5 py-0.5 text-[12px] font-black text-[#6D47D9]">
                          📌 行政資訊
                        </span>
                      )}
                      <span className="rounded-full bg-[#FFF3D6] px-2.5 py-0.5 text-[12px] font-bold text-[#9C6500]">
                        {classLabel}
                      </span>
                    </div>

                    <span className="text-[13px] font-bold text-[#786B5E]">
                      {formatShortHKDate(getEventPrimaryDate(evt))}
                    </span>
                  </div>

                  <h3 className="mt-2.5 text-[19px] leading-snug font-black text-[#3B3028]">
                    {evt.title}
                  </h3>

                  {evt.description && (
                    <p className="mt-1.5 text-[15px] leading-relaxed text-[#5E526E]">
                      {evt.description}
                    </p>
                  )}

                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      {evt.attachment_url && (
                        <button
                          type="button"
                          onClick={() => onOpenAttachment(evt)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#EBF6FF] px-3.5 py-1.5 text-[13px] font-black text-[#1E75C9] transition active:scale-95"
                        >
                          <Paperclip className="h-3.5 w-3.5" />
                          睇附帶文件
                        </button>
                      )}
                    </div>

                    <button
                      id={`btn-admin-read-${evt.id}`}
                      type="button"
                      onClick={() => onToggleRead(evt.id)}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 py-1.5 text-[14px] font-black transition active:scale-95 ${
                        evt.isReadByCurrentParent
                          ? 'bg-[#F6F0E4] text-[#786B5E]'
                          : 'bg-[#A78BFA] text-white shadow-xs hover:bg-[#9370F7]'
                      }`}
                    >
                      <Check className="h-4 w-4" strokeWidth={2.6} />
                      {evt.isReadByCurrentParent ? '已讀' : '標記已知悉'}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
