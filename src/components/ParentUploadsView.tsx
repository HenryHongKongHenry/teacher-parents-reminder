import {
  Check,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Image as ImageIcon,
  Loader2,
  LogOut,
  Pencil,
  X,
} from 'lucide-react'
import { useState } from 'react'
import type { EventItem, SchoolClass, SubmissionRecord } from '../types'
import { formatSubmittedAt } from '../utils/date'
import { PushReminderCard } from './PushReminderCard'

interface ParentUploadsViewProps {
  userId: string
  studentName: string
  currentClassId: string | null
  classes: SchoolClass[]
  userEmail: string | null
  submissions: SubmissionRecord[]
  eventsById: Map<string, EventItem>
  onUpdateStudentProfile: (updates: {
    student_name: string
    class_id: string | null
  }) => Promise<void>
  onSignOut: () => Promise<void>
  onNotify: (message: string) => void
  onPreview: (submission: SubmissionRecord, noticeTitle: string) => void
}

export function ParentUploadsView({
  userId,
  studentName,
  currentClassId,
  classes,
  userEmail,
  submissions,
  eventsById,
  onUpdateStudentProfile,
  onSignOut,
  onNotify,
  onPreview,
}: ParentUploadsViewProps) {
  const [isEditingProfile, setIsEditingProfile] = useState(false)
  const [draftName, setDraftName] = useState(studentName)
  const [draftClassId, setDraftClassId] = useState<string>(currentClassId ?? '')
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)

  const activeClasses = classes.filter((c) => c.is_active)
  const currentClassName =
    classes.find((c) => c.id === currentClassId)?.name ?? '未揀班級'

  const verifiedCount = submissions.filter((s) => s.status === 'verified').length
  const pendingCount = submissions.length - verifiedCount

  const openEditor = () => {
    setDraftName(studentName)
    setDraftClassId(currentClassId ?? activeClasses[0]?.id ?? '')
    setIsEditingProfile(true)
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = draftName.trim()
    if (!trimmed) return
    setIsSavingProfile(true)
    try {
      await onUpdateStudentProfile({
        student_name: trimmed,
        class_id: draftClassId || null,
      })
      setIsEditingProfile(false)
    } finally {
      setIsSavingProfile(false)
    }
  }

  const handleSignOutClick = async () => {
    setIsSigningOut(true)
    try {
      await onSignOut()
    } finally {
      setIsSigningOut(false)
    }
  }

  return (
    <div className="space-y-4 pb-4">
      <h1 className="text-[22px] font-black text-[#3B3028]">🗂️ 我的上傳</h1>

      {/* 頂部：小朋友資料（修改小朋友姓名／轉班）及 登出入口 */}
      <section aria-label="小朋友資料與帳戶操作" className="cute-card p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[18px] font-black text-[#3B3028]">
                🧒 {studentName}
              </span>
              <span className="rounded-full bg-[#FFF3D6] px-2.5 py-0.5 text-[12px] font-black text-[#9C6500]">
                {currentClassName}
              </span>
            </div>
            {userEmail && (
              <p className="mt-0.5 truncate text-[12px] font-bold text-[#786B5E]">
                {userEmail}
              </p>
            )}
          </div>

          <button
            id="btn-parent-logout"
            type="button"
            disabled={isSigningOut}
            onClick={() => void handleSignOutClick()}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-full bg-[#FFF0F0] px-3.5 py-1.5 text-[13px] font-black text-[#D64545] transition active:scale-95 hover:bg-[#FFE0E0]"
          >
            {isSigningOut ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LogOut className="h-3.5 w-3.5" />
            )}
            登出
          </button>
        </div>

        {!isEditingProfile ? (
          <button
            id="btn-edit-child-class"
            type="button"
            onClick={openEditor}
            className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-[#FFF3D6] px-4 py-2 text-[14px] font-black text-[#9C6500] transition active:scale-95 hover:bg-[#FFE8B3]"
          >
            <Pencil className="h-4 w-4" />
            修改小朋友姓名／轉班
          </button>
        ) : (
          <form
            onSubmit={(e) => void handleSaveProfile(e)}
            className="animate-fade-in mt-3.5 space-y-3 border-t border-[#F3ECE1] pt-3.5"
          >
            <div>
              <label
                htmlFor="inline-student-name"
                className="mb-1 block text-[13px] font-black text-[#786B5E]"
              >
                小朋友姓名
              </label>
              <input
                id="inline-student-name"
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="例：陳樂天"
                className="w-full rounded-2xl border-2 border-[#F3ECE1] bg-[#FFFDF7] px-3.5 py-2.5 text-[16px] font-bold text-[#3B3028] focus:border-[#FFB830] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <span className="mb-1.5 block text-[13px] font-black text-[#786B5E]">
                所屬班級（轉班會即時切換該班日程）
              </span>
              <div className="flex flex-wrap gap-1.5">
                {activeClasses.map((cls) => (
                  <button
                    key={cls.id}
                    id={`btn-select-child-class-${cls.id}`}
                    type="button"
                    onClick={() => setDraftClassId(cls.id)}
                    className={`rounded-full px-3.5 py-1.5 text-[13px] font-black transition active:scale-95 ${
                      draftClassId === cls.id
                        ? 'bg-[#FFB830] text-[#3B3028] shadow-xs'
                        : 'border border-[#F3ECE1] bg-[#FFFDF7] text-[#3B3028]'
                    }`}
                  >
                    {cls.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsEditingProfile(false)}
                className="inline-flex min-h-[42px] items-center justify-center gap-1 rounded-full bg-[#F6F0E4] px-4 text-[14px] font-bold text-[#786B5E] transition active:scale-95"
              >
                <X className="h-4 w-4" />
                取消
              </button>
              <button
                id="btn-save-child-class"
                type="submit"
                disabled={isSavingProfile || !draftName.trim()}
                className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#52C498] px-4 text-[15px] font-black text-white shadow-xs transition active:scale-95 disabled:opacity-60"
              >
                {isSavingProfile ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="h-4 w-4" strokeWidth={2.8} />
                )}
                儲存修改
              </button>
            </div>
          </form>
        )}
      </section>

      {/* 個人設定：每日返學／通告提醒（與【今日】頁完全同步） */}
      <PushReminderCard
        userId={userId}
        onNotify={onNotify}
        idPrefix="settings-"
      />

      {/* 上傳狀態摘要 */}
      <div className="flex gap-2.5">
        <div className="flex flex-1 items-center justify-between rounded-3xl border-[1.5px] border-[#BFEBD7] bg-[#EFFBF5] px-4 py-3">
          <span className="text-[14px] font-black text-[#2D7A5B]">老師已收妥 ✅</span>
          <span className="text-[22px] font-black text-[#52C498]">
            {verifiedCount}
          </span>
        </div>
        <div className="flex flex-1 items-center justify-between rounded-3xl border-[1.5px] border-[#FFE3A3] bg-[#FFF3D6] px-4 py-3">
          <span className="text-[14px] font-black text-[#9C6500]">待老師確認</span>
          <span className="text-[22px] font-black text-[#D98800]">
            {pendingCount}
          </span>
        </div>
      </div>

      {/* 上傳紀錄列表 */}
      {submissions.length === 0 ? (
        <div className="cute-card p-8 text-center">
          <p className="text-[36px]" aria-hidden="true">
            📭
          </p>
          <p className="mt-2 text-[18px] font-black text-[#3B3028]">
            暫時未有上傳紀錄
          </p>
          <p className="mt-1 text-[15px] text-[#786B5E]">
            去「今日」撳「📸 影相／上傳 PDF」交回條後，就會自動出現喺度啦！
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {submissions.map((sub) => {
            const evt = eventsById.get(sub.event_id)
            const title = evt?.title ?? '學校通告回條'
            const isVerified = sub.status === 'verified'
            const isSvgPreview = sub.file_url.startsWith('data:image/svg+xml')
            const isNativePdf = sub.file_type === 'pdf' && !isSvgPreview
            const displayFileName =
              sub.file_name ??
              (sub.file_type === 'pdf'
                ? `${sub.student_name}_回條.pdf`
                : `${sub.student_name}_回條.jpg`)

            return (
              <article key={sub.id} className="cute-card overflow-hidden p-4">
                <div className="flex gap-3.5">
                  <button
                    id={`btn-thumb-${sub.id}`}
                    type="button"
                    onClick={() => onPreview(sub, title)}
                    aria-label={`預覽 ${title}`}
                    className="group relative h-24 w-20 shrink-0 overflow-hidden rounded-2xl border border-[#F3ECE1] bg-[#FFFDF7] transition active:scale-95"
                  >
                    {isNativePdf ? (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-[#FFF0F0] text-[#FF7A7A]">
                        <FileText className="h-8 w-8" />
                        <span className="mt-1 text-[11px] font-black">PDF</span>
                      </div>
                    ) : (
                      <img
                        src={sub.file_url}
                        alt={displayFileName}
                        className="h-full w-full object-cover transition group-hover:scale-105"
                      />
                    )}
                    <span className="absolute right-1 bottom-1 rounded-full bg-[#3B3028]/80 px-2 py-0.5 text-[10px] font-bold text-white">
                      {sub.file_type === 'pdf' ? 'PDF' : '相片'}
                    </span>
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      {isVerified ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#52C498] px-2.5 py-1 text-[12px] font-black text-white">
                          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.6} />
                          老師已收妥 ✅
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF3D6] px-2.5 py-1 text-[12px] font-black text-[#9C6500]">
                          <Clock className="h-3.5 w-3.5" strokeWidth={2.6} />
                          已提交（待老師確認）
                        </span>
                      )}
                    </div>

                    <h2 className="mt-2 line-clamp-2 text-[17px] leading-snug font-black text-[#3B3028]">
                      {title}
                    </h2>

                    <p className="mt-1 text-[12px] font-bold text-[#786B5E]">
                      提交於 {formatSubmittedAt(sub.submitted_at)}
                    </p>

                    {sub.parent_note && (
                      <p className="mt-1 truncate text-[13px] font-bold text-[#1E75C9]">
                        💬 {sub.parent_note}
                      </p>
                    )}

                    <p className="mt-1 flex items-center gap-1 truncate text-[12px] text-[#786B5E]">
                      {sub.file_type === 'pdf' ? (
                        <FileText className="h-3.5 w-3.5 shrink-0 text-[#FF7A7A]" />
                      ) : (
                        <ImageIcon className="h-3.5 w-3.5 shrink-0 text-[#5BB5FF]" />
                      )}
                      <span className="truncate">{displayFileName}</span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onPreview(sub, title)}
                  className="mt-3.5 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#FFF3D6] px-4 py-2.5 text-[15px] font-black text-[#3B3028] transition active:scale-95 hover:bg-[#FFE8B3]"
                >
                  <Eye className="h-4.5 w-4.5 text-[#D98800]" />
                  放大預覽已交檔案
                </button>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
