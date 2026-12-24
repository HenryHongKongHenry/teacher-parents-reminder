import {
  ArrowLeft,
  Bell,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  Image as ImageIcon,
  Loader2,
  MessageSquareText,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import type {
  EventItem,
  SchoolClass,
  SubmissionRecord,
  UserProfile,
} from '../types'
import { getEventPrimaryDate } from '../types'
import { formatShortHKDate, formatSubmittedAt } from '../utils/date'

interface TeacherSubmissionsViewProps {
  classes: SchoolClass[]
  classById: Map<string, SchoolClass>
  events: EventItem[]
  parentProfiles: UserProfile[]
  submissions: SubmissionRecord[]
  onPreviewSubmission: (
    submission: SubmissionRecord,
    noticeTitle: string,
    studentLabel: string,
  ) => void
  onConfirmReceipt: (submissionId: string) => Promise<void>
  onSendReminder: (studentName: string, noticeTitle: string) => void
}

type RosterFilter = 'all' | 'missing' | 'submitted' | 'pending_review'

export function TeacherSubmissionsView({
  classes,
  classById,
  events,
  parentProfiles,
  submissions,
  onPreviewSubmission,
  onConfirmReceipt,
  onSendReminder,
}: TeacherSubmissionsViewProps) {
  const [selectedClassId, setSelectedClassId] = useState<string>('all')
  const [selectedNoticeId, setSelectedNoticeId] = useState<string | null>(null)
  const [inlinePreviewSubId, setInlinePreviewSubId] = useState<string | null>(null)
  const [rosterFilter, setRosterFilter] = useState<RosterFilter>('all')
  const [remindedKeys, setRemindedKeys] = useState<Set<string>>(() => new Set())
  const [confirmingId, setConfirmingId] = useState<string | null>(null)

  const activeClasses = useMemo(
    () => classes.filter((c) => c.is_active),
    [classes],
  )

  const uploadNotices = useMemo(() => {
    return events
      .filter((evt) => evt.requires_upload)
      .filter(
        (evt) =>
          selectedClassId === 'all' ||
          evt.class_id === null ||
          evt.class_id === selectedClassId,
      )
      .sort((a, b) =>
        getEventPrimaryDate(a).localeCompare(getEventPrimaryDate(b)),
      )
  }, [events, selectedClassId])

  const selectedNotice = useMemo(
    () => uploadNotices.find((n) => n.id === selectedNoticeId) ?? null,
    [uploadNotices, selectedNoticeId],
  )

  const getRosterForNotice = (notice: EventItem): UserProfile[] => {
    const targetClassId =
      notice.class_id ?? (selectedClassId !== 'all' ? selectedClassId : null)

    const baseParents = targetClassId
      ? parentProfiles.filter((p) => p.class_id === targetClassId)
      : parentProfiles

    const noticeSubs = submissions.filter((s) => s.event_id === notice.id)
    const roster: UserProfile[] = [...baseParents]
    const knownParentIds = new Set(baseParents.map((p) => p.id))

    for (const sub of noticeSubs) {
      if (
        !knownParentIds.has(sub.parent_id) &&
        (!targetClassId || !sub.class_id || sub.class_id === targetClassId)
      ) {
        knownParentIds.add(sub.parent_id)
        roster.push({
          id: sub.parent_id,
          email: '',
          role: 'parent',
          display_name: `${sub.student_name}家長`,
          student_name: sub.student_name,
          class_id: sub.class_id ?? targetClassId,
        })
      }
    }

    return roster
  }

  const handleQuickConfirm = async (submissionId: string) => {
    setConfirmingId(submissionId)
    try {
      await onConfirmReceipt(submissionId)
    } finally {
      setConfirmingId(null)
    }
  }

  if (selectedNotice) {
    const rosterParents = getRosterForNotice(selectedNotice)
    const rosterParentIds = new Set(rosterParents.map((p) => p.id))
    const noticeSubs = submissions.filter(
      (s) => s.event_id === selectedNotice.id && rosterParentIds.has(s.parent_id),
    )
    const subByParentId = new Map(noticeSubs.map((s) => [s.parent_id, s]))

    const totalCount = rosterParents.length
    const submittedCount = noticeSubs.length
    const missingCount = Math.max(0, totalCount - submittedCount)
    const pendingReviewCount = noticeSubs.filter(
      (s) => s.status !== 'verified',
    ).length

    const filteredParents = rosterParents.filter((parent) => {
      const sub = subByParentId.get(parent.id)
      if (rosterFilter === 'missing') return !sub
      if (rosterFilter === 'submitted') return Boolean(sub)
      if (rosterFilter === 'pending_review') return sub && sub.status !== 'verified'
      return true
    })

    const handleRemindClick = (parent: UserProfile) => {
      const key = `${selectedNotice.id}:${parent.id}`
      setRemindedKeys((prev) => new Set(prev).add(key))
      onSendReminder(parent.student_name || parent.display_name || '家長', selectedNotice.title)
    }

    const scopeLabel = selectedNotice.class_id
      ? (classById.get(selectedNotice.class_id)?.name ?? '指定班級')
      : selectedClassId === 'all'
        ? '全校各班'
        : (classById.get(selectedClassId)?.name ?? '本班')

    return (
      <div className="space-y-4 pb-4">
        <button
          id="btn-back-to-notices"
          type="button"
          onClick={() => {
            setSelectedNoticeId(null)
            setRosterFilter('all')
          }}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#F3ECE1] bg-white px-4 py-2 text-[15px] font-black text-[#3B3028] shadow-xs transition active:scale-95"
        >
          <ArrowLeft className="h-4.5 w-4.5" strokeWidth={2.5} />
          返回通告列表
        </button>

        <div className="cute-card p-4.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-[#EBF6FF] px-3 py-1 text-[13px] font-black text-[#1E75C9]">
                截止：{formatShortHKDate(getEventPrimaryDate(selectedNotice))}
              </span>
              <span className="rounded-full bg-[#FFF3D6] px-2.5 py-1 text-[12px] font-black text-[#9C6500]">
                {scopeLabel}
              </span>
            </div>
            <span className="text-[15px] font-black text-[#2D7A5B]">
              已交 {submittedCount} / {totalCount} 位
            </span>
          </div>

          <h1 className="mt-2.5 text-[20px] leading-snug font-black text-[#3B3028]">
            {selectedNotice.title}
          </h1>

          <div className="mt-3.5 h-3 w-full overflow-hidden rounded-full bg-[#F6F0E4]">
            <div
              className="h-full rounded-full bg-[#52C498] transition-all duration-300"
              style={{
                width: `${totalCount > 0 ? Math.min(100, Math.round((submittedCount / totalCount) * 100)) : 0}%`,
              }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pb-1">
          {[
            { id: 'all' as const, label: `全部 (${totalCount})` },
            { id: 'missing' as const, label: `未交 (${missingCount})` },
            { id: 'submitted' as const, label: `已交 (${submittedCount})` },
            { id: 'pending_review' as const, label: `待確認 (${pendingReviewCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRosterFilter(tab.id)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[13px] font-black whitespace-nowrap transition active:scale-95 ${
                rosterFilter === tab.id
                  ? 'bg-[#3B3028] text-white'
                  : 'border border-[#F3ECE1] bg-white text-[#786B5E]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {(() => {
          const activePreviewSub =
            noticeSubs.find((s) => s.id === inlinePreviewSubId) ??
            noticeSubs[0] ??
            null
          const activePreviewParent = activePreviewSub
            ? rosterParents.find((p) => p.id === activePreviewSub.parent_id)
            : null
          const activePreviewStudent =
            activePreviewParent?.student_name ||
            activePreviewSub?.student_name ||
            '學生'
          const activePreviewClass = activePreviewParent?.class_id
            ? (classById.get(activePreviewParent.class_id)?.name ?? '')
            : ''

          return (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start lg:gap-6">
              <div className="space-y-3 lg:col-span-6">
          {filteredParents.length === 0 ? (
            <div className="cute-card p-6 text-center text-[15px] font-bold text-[#786B5E]">
              呢個分類下暫時冇學生 ✨
            </div>
          ) : (
            filteredParents.map((parent, idx) => {
              const sub = subByParentId.get(parent.id)
              const remindKey = `${selectedNotice.id}:${parent.id}`
              const alreadyReminded = remindedKeys.has(remindKey)
              const studentName = parent.student_name || sub?.student_name || '未填學生名'
              const className = parent.class_id
                ? (classById.get(parent.class_id)?.name ?? '')
                : ''

              return (
                <div
                  key={parent.id}
                  className={`rounded-3xl border-[1.5px] bg-white p-4 shadow-[0_6px_18px_-8px_rgba(120,95,65,0.12)] ${
                    sub ? 'border-[#F3ECE1]' : 'border-[#FFD4D4]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-[15px] font-black ${
                          sub
                            ? 'bg-[#EFFBF5] text-[#2D7A5B]'
                            : 'bg-[#FFF0F0] text-[#D64545]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-[18px] font-black text-[#3B3028]">
                            {studentName}
                          </p>
                          {className && (
                            <span className="rounded-full bg-[#FFF3D6] px-2 py-0.5 text-[11px] font-bold text-[#9C6500]">
                              {className}
                            </span>
                          )}
                        </div>
                        <p className="text-[13px] font-bold text-[#786B5E]">
                          家長：{parent.display_name || parent.email || '已登記家長'}
                          {sub ? ` · ${formatSubmittedAt(sub.submitted_at)}` : ''}
                        </p>
                      </div>
                    </div>

                    {sub ? (
                      sub.status === 'verified' ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#52C498] px-3 py-1 text-[12px] font-black text-white">
                          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.6} />
                          已收妥
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FFF3D6] px-3 py-1 text-[12px] font-black text-[#9C6500]">
                          <Clock className="h-3.5 w-3.5" strokeWidth={2.6} />
                          待確認
                        </span>
                      )
                    ) : (
                      <span className="inline-flex shrink-0 rounded-full bg-[#FF7A7A] px-3 py-1 text-[12px] font-black text-white">
                        未交
                      </span>
                    )}
                  </div>

                  {sub?.parent_note && (
                    <p className="mt-2.5 flex items-start gap-1.5 rounded-2xl bg-[#FFFDF7] px-3 py-2 text-[14px] font-bold text-[#3B3028] ring-1 ring-[#F3ECE1]">
                      <MessageSquareText className="mt-0.5 h-4 w-4 shrink-0 text-[#5BB5FF]" />
                      <span>{sub.parent_note}</span>
                    </p>
                  )}

                  <div className="mt-3.5 flex gap-2">
                    {sub ? (
                      <>
                        <button
                          id={`btn-teacher-preview-${sub.id}`}
                          type="button"
                          onClick={() => {
                            setInlinePreviewSubId(sub.id)
                            if (window.innerWidth < 1024) {
                              onPreviewSubmission(
                                sub,
                                selectedNotice.title,
                                `${className ? `${className} · ` : ''}${studentName}`,
                              )
                            }
                          }}
                          className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#EBF6FF] px-3.5 py-2 text-[15px] font-black text-[#1E75C9] transition active:scale-95 hover:bg-[#D9EEFF]"
                        >
                          {sub.file_type === 'pdf' ? (
                            <FileText className="h-4.5 w-4.5" />
                          ) : (
                            <ImageIcon className="h-4.5 w-4.5" />
                          )}
                          <Eye className="h-4 w-4" />
                          睇{sub.file_type === 'pdf' ? ' PDF' : '相片'}
                        </button>

                        {sub.status !== 'verified' && (
                          <button
                            id={`btn-quick-confirm-${sub.id}`}
                            type="button"
                            disabled={confirmingId === sub.id}
                            onClick={() => void handleQuickConfirm(sub.id)}
                            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-[#52C498] px-4 py-2 text-[15px] font-black text-white transition active:scale-95 hover:bg-[#41B086] disabled:opacity-60"
                          >
                            {confirmingId === sub.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Check className="h-4.5 w-4.5" strokeWidth={2.8} />
                            )}
                            確認已收妥
                          </button>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={alreadyReminded}
                        onClick={() => handleRemindClick(parent)}
                        className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full px-4 py-2 text-[15px] font-black transition active:scale-95 ${
                          alreadyReminded
                            ? 'bg-[#F6F0E4] text-[#786B5E]'
                            : 'bg-[#FFF0F0] text-[#D64545] hover:bg-[#FFE3E3]'
                        }`}
                      >
                        <Bell className="h-4.5 w-4.5" />
                        {alreadyReminded ? '已發送催交提醒 ✉️' : '一鍵發送催交提醒'}
                      </button>
                    )}
                  </div>
                </div>
              )
            })
          )}
              </div>

              {/* 右欄：電腦版即時放大預覽區 */}
              <aside
                aria-label="電腦版檔案即時預覽"
                className="cute-card hidden space-y-4 p-5 lg:sticky lg:top-6 lg:col-span-6 lg:block"
              >
                {activePreviewSub ? (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF6FF] px-3 py-1 text-[12px] font-black text-[#1E75C9]">
                          {activePreviewSub.file_type === 'pdf'
                            ? '📄 PDF 文件即時預覽'
                            : '🖼️ 相片即時預覽'}
                        </span>
                        <h3 className="mt-2 truncate text-[19px] font-black text-[#3B3028]">
                          {activePreviewClass ? `${activePreviewClass} · ` : ''}
                          {activePreviewStudent}
                        </h3>
                        <p className="text-[13px] font-bold text-[#786B5E]">
                          提交時間：{formatSubmittedAt(activePreviewSub.submitted_at)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onPreviewSubmission(
                            activePreviewSub,
                            selectedNotice.title,
                            `${activePreviewClass ? `${activePreviewClass} · ` : ''}${activePreviewStudent}`,
                          )
                        }
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F6F0E4] px-3 py-1.5 text-[12px] font-black text-[#3B3028] transition active:scale-95 hover:bg-[#EDE4D4]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        全螢幕放大
                      </button>
                    </div>

                    <div className="overflow-hidden rounded-2xl border border-[#F3ECE1] bg-[#FFFDF7]">
                      {activePreviewSub.file_type === 'pdf' ? (
                        <iframe
                          src={activePreviewSub.file_url}
                          title={`${activePreviewStudent} PDF 預覽`}
                          className="h-[440px] w-full bg-white"
                        />
                      ) : (
                        <img
                          src={activePreviewSub.file_url}
                          alt={`${activePreviewStudent} 上傳相片`}
                          className="max-h-[460px] w-full bg-[#FAF6EE] object-contain"
                        />
                      )}
                    </div>

                    {activePreviewSub.parent_note && (
                      <p className="rounded-2xl bg-[#FFFDF7] px-3.5 py-2.5 text-[14px] font-medium text-[#786B5E]">
                        💬 家長備註：{activePreviewSub.parent_note}
                      </p>
                    )}

                    <div className="flex items-center gap-2.5">
                      <a
                        href={activePreviewSub.file_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-full border border-[#F3ECE1] bg-white px-4 py-2 text-[14px] font-black text-[#3B3028] transition active:scale-95 hover:border-[#FFB830]"
                      >
                        <ExternalLink className="h-4 w-4" />
                        新分頁開啟
                      </a>

                      {activePreviewSub.status === 'verified' ? (
                        <span className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#EFFBF5] px-4 py-2 text-[15px] font-black text-[#2D7A5B]">
                          <CheckCircle2 className="h-5 w-5 text-[#52C498]" />
                          老師已收妥 ✅
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={confirmingId === activePreviewSub.id}
                          onClick={() => void handleQuickConfirm(activePreviewSub.id)}
                          className="flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#52C498] px-5 py-2 text-[15px] font-black text-white shadow-xs transition active:scale-95 hover:bg-[#41B086] disabled:opacity-60"
                        >
                          {confirmingId === activePreviewSub.id ? (
                            <Loader2 className="h-4.5 w-4.5 animate-spin" />
                          ) : (
                            <Check className="h-5 w-5" strokeWidth={2.8} />
                          )}
                          確認已收妥
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="py-16 text-center">
                    <p className="text-[40px]" aria-hidden="true">
                      📂
                    </p>
                    <p className="mt-2 text-[17px] font-black text-[#3B3028]">
                      暫時未有已提交的檔案
                    </p>
                    <p className="mt-1 text-[14px] font-medium text-[#786B5E]">
                      家長上傳相片或 PDF 後，點選左邊學生即可在此即時放大預覽。
                    </p>
                  </div>
                )}
              </aside>
            </div>
          )
        })()}
      </div>
    )
  }

  return (
    <div className="space-y-4 pb-4">
      <h1 className="text-[22px] font-black text-[#3B3028]">📋 各班收件進度</h1>

      <div className="flex flex-wrap items-center gap-1.5 pb-0.5">
        <button
          id="btn-filter-class-all"
          type="button"
          onClick={() => setSelectedClassId('all')}
          className={`rounded-full px-3.5 py-1.5 text-[13px] font-black whitespace-nowrap transition active:scale-95 ${
            selectedClassId === 'all'
              ? 'bg-[#FFB830] text-[#3B3028] shadow-xs'
              : 'border border-[#F3ECE1] bg-white text-[#786B5E]'
          }`}
        >
          全部班級
        </button>
        {activeClasses.map((cls) => (
          <button
            key={cls.id}
            id={`btn-filter-class-${cls.id}`}
            type="button"
            onClick={() => setSelectedClassId(cls.id)}
            className={`rounded-full px-3.5 py-1.5 text-[13px] font-black whitespace-nowrap transition active:scale-95 ${
              selectedClassId === cls.id
                ? 'bg-[#FFB830] text-[#3B3028] shadow-xs'
                : 'border border-[#F3ECE1] bg-white text-[#3B3028]'
            }`}
          >
            {cls.name}
          </button>
        ))}
      </div>

      {uploadNotices.length === 0 ? (
        <div className="cute-card p-8 text-center">
          <p className="text-[17px] font-black text-[#3B3028]">
            呢個班級暫時未有需要收集檔案嘅通告 ✨
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {uploadNotices.map((notice) => {
            const roster = getRosterForNotice(notice)
            const rosterIds = new Set(roster.map((p) => p.id))
            const noticeSubs = submissions.filter(
              (s) => s.event_id === notice.id && rosterIds.has(s.parent_id),
            )
            const submittedCount = noticeSubs.length
            const totalCount = Math.max(roster.length, submittedCount)
            const missingCount = Math.max(0, totalCount - submittedCount)
            const pendingReviewCount = noticeSubs.filter(
              (s) => s.status !== 'verified',
            ).length
            const pct =
              totalCount > 0 ? Math.round((submittedCount / totalCount) * 100) : 0
            const classLabel = notice.class_id
              ? (classById.get(notice.class_id)?.name ?? '指定班級')
              : '全校'

            return (
              <button
                key={notice.id}
                id={`btn-notice-progress-${notice.id}`}
                type="button"
                onClick={() => setSelectedNoticeId(notice.id)}
                className="cute-card w-full p-4.5 text-left transition active:scale-[0.98] hover:border-[#FFB830]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full bg-[#FFFDF7] px-2.5 py-1 text-[13px] font-bold whitespace-nowrap text-[#786B5E] ring-1 ring-[#F3ECE1]">
                      截止：{formatShortHKDate(getEventPrimaryDate(notice))}
                    </span>
                    <span className="rounded-full bg-[#FFF3D6] px-2.5 py-1 text-[12px] font-black whitespace-nowrap text-[#9C6500]">
                      {classLabel}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {pendingReviewCount > 0 && (
                      <span className="rounded-full bg-[#FFF3D6] px-2.5 py-1 text-[12px] font-black whitespace-nowrap text-[#9C6500]">
                        {pendingReviewCount} 份待確認
                      </span>
                    )}
                    {missingCount === 0 ? (
                      <span className="rounded-full bg-[#EFFBF5] px-2.5 py-1 text-[12px] font-black whitespace-nowrap text-[#2D7A5B]">
                        已交齊
                      </span>
                    ) : (
                      <span className="rounded-full bg-[#FFF0F0] px-2.5 py-1 text-[12px] font-black whitespace-nowrap text-[#D64545]">
                        {missingCount} 位未交
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <h2 className="text-[19px] leading-snug font-black text-[#3B3028]">
                    {notice.title}
                  </h2>
                  <ChevronRight className="h-5.5 w-5.5 shrink-0 text-[#9C8F82]" />
                </div>

                <div className="mt-3.5 flex items-center gap-3">
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-[#F6F0E4]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        missingCount === 0 ? 'bg-[#52C498]' : 'bg-[#FFB830]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="shrink-0 text-[15px] font-black text-[#3B3028]">
                    {submittedCount}/{totalCount}
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
