import {
  CheckCircle2,
  Loader2,
  Paperclip,
  Pencil,
  Pin,
  Send,
  Trash2,
  X,
} from 'lucide-react'
import { useRef, useState } from 'react'
import {
  uploadFileToPrivateStorage,
  type EventMutationInput,
} from '../services/supabaseData'
import type { EventCategory, EventItem, SchoolClass } from '../types'
import { getEventPrimaryDate } from '../types'
import { addDaysISO, formatShortHKDate, getTodayISO } from '../utils/date'
import { compressImageFile } from '../utils/imageCompression'

interface TeacherPublishViewProps {
  classes: SchoolClass[]
  classById: Map<string, SchoolClass>
  events: EventItem[]
  onPublishEvent: (
    payload: EventMutationInput,
    previewAttachmentUrl?: string | null,
  ) => Promise<void>
  onUpdateEvent: (
    eventId: string,
    payload: EventMutationInput,
    previewAttachmentUrl?: string | null,
  ) => Promise<void>
  onDeleteEvent: (eventId: string) => Promise<void>
}

const CATEGORIES: Array<{
  value: EventCategory
  label: string
  emoji: string
  dotClass: string
  pillClass: string
}> = [
  {
    value: 'notice',
    label: '通告',
    emoji: '📮',
    dotClass: 'bg-[#FF7A7A]',
    pillClass: 'bg-[#FFF0F0] text-[#D64545]',
  },
  {
    value: 'activity',
    label: '活動',
    emoji: '🎈',
    dotClass: 'bg-[#5BB5FF]',
    pillClass: 'bg-[#EBF6FF] text-[#1E75C9]',
  },
  {
    value: 'holiday',
    label: '假期',
    emoji: '🌿',
    dotClass: 'bg-[#52C498]',
    pillClass: 'bg-[#EFFBF5] text-[#2D7A5B]',
  },
  {
    value: 'admin',
    label: '行政資訊',
    emoji: '📌',
    dotClass: 'bg-[#A78BFA]',
    pillClass: 'bg-[#F5F0FF] text-[#6D47D9]',
  },
]

export function TeacherPublishView({
  classes,
  classById,
  events,
  onPublishEvent,
  onUpdateEvent,
  onDeleteEvent,
}: TeacherPublishViewProps) {
  const defaultDate = addDaysISO(getTodayISO(), 3)
  const attachInputRef = useRef<HTMLInputElement>(null)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<EventCategory>('notice')
  const [dueDate, setDueDate] = useState(defaultDate)
  const [eventDate, setEventDate] = useState('')
  const [description, setDescription] = useState('')
  const [requiresUpload, setRequiresUpload] = useState(true)
  const [isPinned, setIsPinned] = useState(false)
  const [targetClassId, setTargetClassId] = useState<string>('all')
  const [attachmentPath, setAttachmentPath] = useState<string | null>(null)
  const [attachmentUrl, setAttachmentUrl] = useState<string | null>(null)
  const [attachmentName, setAttachmentName] = useState<string | null>(null)
  const [isUploadingAttach, setIsUploadingAttach] = useState(false)

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState('')
  const [statusBanner, setStatusBanner] = useState<string | null>(null)

  const activeClasses = classes.filter((c) => c.is_active)

  const resetForm = () => {
    setEditingId(null)
    setTitle('')
    setCategory('notice')
    setDueDate(defaultDate)
    setEventDate('')
    setDescription('')
    setRequiresUpload(true)
    setIsPinned(false)
    setTargetClassId('all')
    setAttachmentPath(null)
    setAttachmentUrl(null)
    setAttachmentName(null)
    setErrorMsg('')
  }

  const handleCategoryChange = (nextCat: EventCategory) => {
    setCategory(nextCat)
    if (!editingId) {
      setRequiresUpload(nextCat === 'notice')
      setIsPinned(nextCat === 'admin')
      if (nextCat === 'notice') {
        if (!dueDate) setDueDate(defaultDate)
      } else if (!eventDate) {
        setEventDate(defaultDate)
      }
    }
  }

  const startEditing = (evt: EventItem) => {
    setEditingId(evt.id)
    setTitle(evt.title)
    setCategory(evt.category)
    setDueDate(evt.due_date ?? '')
    setEventDate(evt.event_date ?? '')
    setDescription(evt.description)
    setRequiresUpload(evt.requires_upload)
    setIsPinned(evt.is_pinned)
    setTargetClassId(evt.class_id ?? 'all')
    setAttachmentPath(evt.attachment_path)
    setAttachmentUrl(evt.attachment_url ?? null)
    setAttachmentName(evt.attachment_path ? '已附帶通告文件' : null)
    setErrorMsg('')
    setStatusBanner(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleAttachmentPicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0]
    e.target.value = ''
    if (!rawFile) return
    setIsUploadingAttach(true)
    setErrorMsg('')
    try {
      let fileToUpload = rawFile
      if (rawFile.type.startsWith('image/')) {
        const compressed = await compressImageFile(rawFile, { maxWidth: 1280, quality: 0.8 })
        fileToUpload = compressed.file
      }
      const { filePath, signedUrl } = await uploadFileToPrivateStorage(
        fileToUpload,
        { kind: 'attachment' },
        () => {},
      )
      setAttachmentPath(filePath)
      setAttachmentUrl(signedUrl)
      setAttachmentName(fileToUpload.name)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '上載附件失敗')
    } finally {
      setIsUploadingAttach(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setErrorMsg('請輸入通告或事項標題呀 ✏️')
      return
    }

    const effectiveDueDate = category === 'notice' ? (dueDate || defaultDate) : null
    const effectiveEventDate =
      category === 'notice' ? (eventDate || null) : (eventDate || dueDate || defaultDate)

    setErrorMsg('')
    setIsSubmitting(true)
    const payload: EventMutationInput = {
      class_id: targetClassId === 'all' ? null : targetClassId,
      title: trimmedTitle,
      description: description.trim(),
      category,
      event_date: effectiveEventDate,
      due_date: effectiveDueDate,
      requires_upload: requiresUpload,
      attachment_path: attachmentPath,
      is_pinned: isPinned,
    }

    try {
      if (editingId) {
        await onUpdateEvent(editingId, payload, attachmentUrl)
        setStatusBanner(`已更新「${trimmedTitle}」✨`)
      } else {
        await onPublishEvent(payload, attachmentUrl)
        setStatusBanner(`已即時發布「${trimmedTitle}」至家長端！🎉`)
      }
      resetForm()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '儲存失敗，請重試')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async (eventId: string) => {
    setDeletingId(eventId)
    try {
      await onDeleteEvent(eventId)
      if (editingId === eventId) resetForm()
      setConfirmDeleteId(null)
    } finally {
      setDeletingId(null)
    }
  }

  const sortedEvents = [...events].sort((a, b) =>
    getEventPrimaryDate(a).localeCompare(getEventPrimaryDate(b)),
  )

  return (
    <div className="space-y-6 pb-4">
      <div className="flex items-center justify-between">
        <h1 className="text-[22px] font-black text-[#3B3028]">
          {editingId ? '✏️ 編輯事項' : '✨ 發布事項／通告'}
        </h1>
        {editingId && (
          <button
            type="button"
            onClick={resetForm}
            className="inline-flex items-center gap-1 rounded-full bg-[#F6F0E4] px-3 py-1.5 text-[13px] font-black text-[#786B5E] transition active:scale-95"
          >
            <X className="h-4 w-4" />
            取消編輯
          </button>
        )}
      </div>

      {statusBanner && (
        <div className="animate-fade-in flex items-center gap-2.5 rounded-3xl border border-[#BFEBD7] bg-[#EFFBF5] px-4 py-3 text-[15px] font-black text-[#2D7A5B]">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-[#52C498]" />
          <span>{statusBanner}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="cute-card space-y-4.5 p-5 lg:sticky lg:top-6 lg:col-span-5"
      >
        <div>
          <label
            htmlFor="publish-title"
            className="mb-1.5 block text-[15px] font-black text-[#3B3028]"
          >
            標題 <span className="text-[#FF7A7A]">*</span>
          </label>
          <input
            id="publish-title"
            type="text"
            disabled={isSubmitting}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value)
              if (errorMsg) setErrorMsg('')
            }}
            placeholder="例：親子郊遊日家長回條"
            className="w-full rounded-2xl border-2 border-[#F3ECE1] bg-[#FFFDF7] px-4 py-3.5 text-[16px] font-bold text-[#3B3028] placeholder:font-medium placeholder:text-[#A99D90] focus:border-[#FFB830] focus:bg-white focus:outline-none disabled:opacity-60"
          />
        </div>

        <div>
          <span className="mb-2 block text-[15px] font-black text-[#3B3028]">
            類別
          </span>
          <div className="grid grid-cols-2 gap-2">
            {CATEGORIES.map((cat) => {
              const active = category === cat.value
              return (
                <button
                  key={cat.value}
                  id={`btn-cat-${cat.value}`}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleCategoryChange(cat.value)}
                  className={`flex min-h-[48px] items-center justify-center gap-2 rounded-full border-2 text-[15px] font-black transition active:scale-95 ${
                    active
                      ? 'border-[#3B3028] bg-[#3B3028] text-white shadow-xs'
                      : 'border-[#F3ECE1] bg-[#FFFDF7] text-[#3B3028] hover:border-[#FFB830]'
                  }`}
                >
                  <span className={`h-2.5 w-2.5 rounded-full ${cat.dotClass}`} />
                  {cat.emoji} {cat.label}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <span className="mb-2 block text-[15px] font-black text-[#3B3028]">
            發放對象
          </span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setTargetClassId('all')}
              className={`rounded-full px-3.5 py-1.5 text-[14px] font-black transition active:scale-95 ${
                targetClassId === 'all'
                  ? 'bg-[#FFB830] text-[#3B3028]'
                  : 'border border-[#F3ECE1] bg-[#FFFDF7] text-[#786B5E]'
              }`}
            >
              🏫 全校適用
            </button>
            {activeClasses.map((cls) => (
              <button
                key={cls.id}
                type="button"
                disabled={isSubmitting}
                onClick={() => setTargetClassId(cls.id)}
                className={`rounded-full px-3.5 py-1.5 text-[14px] font-black transition active:scale-95 ${
                  targetClassId === cls.id
                    ? 'bg-[#FFB830] text-[#3B3028]'
                    : 'border border-[#F3ECE1] bg-[#FFFDF7] text-[#3B3028]'
                }`}
              >
                {cls.name}
              </button>
            ))}
          </div>
        </div>

        {/* Date fields matching due_date & event_date */}
        {category === 'notice' ? (
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="publish-due-date"
                className="mb-1.5 block text-[14px] font-black text-[#3B3028]"
              >
                截止日期 <span className="text-[#FF7A7A]">*</span>
              </label>
              <input
                id="publish-due-date"
                type="date"
                disabled={isSubmitting}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-2xl border-2 border-[#F3ECE1] bg-[#FFFDF7] px-3 py-3 text-[15px] font-bold text-[#3B3028] focus:border-[#FFB830] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="publish-event-date"
                className="mb-1.5 block text-[14px] font-black text-[#786B5E]"
              >
                活動日期（選填）
              </label>
              <input
                id="publish-event-date"
                type="date"
                disabled={isSubmitting}
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full rounded-2xl border-2 border-[#F3ECE1] bg-[#FFFDF7] px-3 py-3 text-[15px] font-bold text-[#3B3028] focus:border-[#FFB830] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        ) : (
          <div>
            <label
              htmlFor="publish-event-date"
              className="mb-1.5 block text-[15px] font-black text-[#3B3028]"
            >
              事項日期 <span className="text-[#FF7A7A]">*</span>
            </label>
            <input
              id="publish-event-date"
              type="date"
              disabled={isSubmitting}
              value={eventDate || defaultDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="w-full rounded-2xl border-2 border-[#F3ECE1] bg-[#FFFDF7] px-4 py-3 text-[16px] font-bold text-[#3B3028] focus:border-[#FFB830] focus:bg-white focus:outline-none"
            />
          </div>
        )}

        <div>
          <label
            htmlFor="publish-note"
            className="mb-1.5 block text-[15px] font-black text-[#3B3028]"
          >
            簡短備註（選填）
          </label>
          <textarea
            id="publish-note"
            rows={2}
            disabled={isSubmitting}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="例：請著運動服、帶水樽或簽妥後影相上傳"
            className="w-full resize-none rounded-2xl border-2 border-[#F3ECE1] bg-[#FFFDF7] px-4 py-3 text-[15px] font-medium text-[#3B3028] placeholder:text-[#A99D90] focus:border-[#FFB830] focus:bg-white focus:outline-none"
          />
        </div>

        {/* Optional teacher notice attachment */}
        <div>
          <input
            ref={attachInputRef}
            type="file"
            accept="image/*,application/pdf"
            className="hidden"
            onChange={(e) => void handleAttachmentPicked(e)}
          />
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#F3ECE1] bg-[#FFFDF7] px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="text-[14px] font-black text-[#3B3028]">
                📎 附帶通告 PDF／圖片（選填）
              </p>
              {attachmentName && (
                <p className="truncate text-[12px] font-bold text-[#1E75C9]">
                  已選：{attachmentName}
                </p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {attachmentPath && (
                <button
                  type="button"
                  onClick={() => {
                    setAttachmentPath(null)
                    setAttachmentUrl(null)
                    setAttachmentName(null)
                  }}
                  className="rounded-full bg-[#FFF0F0] px-2.5 py-1.5 text-[12px] font-black text-[#D64545]"
                >
                  移除
                </button>
              )}
              <button
                type="button"
                disabled={isUploadingAttach}
                onClick={() => attachInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-full bg-[#EBF6FF] px-3 py-1.5 text-[13px] font-black text-[#1E75C9] transition active:scale-95"
              >
                {isUploadingAttach ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Paperclip className="h-3.5 w-3.5" />
                )}
                揀選檔案
              </button>
            </div>
          </div>
        </div>

        {/* Toggles: requires_upload & is_pinned */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#F3ECE1] bg-[#FFFDF7] p-3.5">
            <div>
              <p className="text-[15px] font-black text-[#3B3028]">
                需要家長上傳相片／PDF
              </p>
              <p className="mt-0.5 text-[13px] font-medium text-[#786B5E]">
                開啟後顯示「立即上傳」按鈕並追蹤收件名單
              </p>
            </div>
            <button
              id="toggle-requires-upload"
              type="button"
              role="switch"
              aria-checked={requiresUpload}
              disabled={isSubmitting}
              onClick={() => setRequiresUpload((prev) => !prev)}
              className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition active:scale-95 ${
                requiresUpload ? 'bg-[#52C498]' : 'bg-[#E3D9CB]'
              }`}
            >
              <span
                className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform ${
                  requiresUpload ? 'translate-x-7' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#E2D6FE] bg-[#F8F4FF] p-3.5">
            <div>
              <p className="flex items-center gap-1 text-[15px] font-black text-[#3B3028]">
                <Pin className="h-4 w-4 text-[#A78BFA]" />
                置頂顯示（行政資訊常用）
              </p>
              <p className="mt-0.5 text-[13px] font-medium text-[#6B5F7A]">
                固定顯示喺家長「今日焦點」上方
              </p>
            </div>
            <button
              id="toggle-is-pinned"
              type="button"
              role="switch"
              aria-checked={isPinned}
              disabled={isSubmitting}
              onClick={() => setIsPinned((prev) => !prev)}
              className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition active:scale-95 ${
                isPinned ? 'bg-[#A78BFA]' : 'bg-[#DDD5EB]'
              }`}
            >
              <span
                className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform ${
                  isPinned ? 'translate-x-7' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        {errorMsg && (
          <p className="rounded-2xl bg-[#FFF0F0] px-3.5 py-2.5 text-[14px] font-bold text-[#D64545]">
            {errorMsg}
          </p>
        )}

        <button
          id="btn-publish-submit"
          type="submit"
          disabled={isSubmitting || isUploadingAttach}
          className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full bg-[#FFB830] px-5 py-3 text-[17px] font-black text-[#3B3028] shadow-sm transition active:scale-95 hover:bg-[#F5A815] disabled:opacity-60"
        >
          {isSubmitting ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Send className="h-5 w-5" strokeWidth={2.5} />
          )}
          {isSubmitting ? '處理中…' : editingId ? '儲存修改' : '立即發布'}
        </button>
      </form>

      {/* Manage Existing Events (Desktop right column) */}
      <section
        aria-labelledby="heading-manage-events"
        className="space-y-3 lg:col-span-7"
      >
        <div className="flex items-center justify-between px-1">
          <h2
            id="heading-manage-events"
            className="text-[19px] font-black text-[#3B3028]"
          >
            🗂️ 已發布事項（{sortedEvents.length}）
          </h2>
          <span className="text-[13px] font-bold text-[#786B5E]">
            可隨時編輯或刪除
          </span>
        </div>

        <div className="space-y-2.5">
          {sortedEvents.map((evt) => {
            const catMeta =
              CATEGORIES.find((c) => c.value === evt.category) ?? CATEGORIES[0]
            const isConfirmingDel = confirmDeleteId === evt.id
            const classLabel = evt.class_id
              ? (classById.get(evt.class_id)?.name ?? '指定班級')
              : '全校'

            return (
              <div key={evt.id} className="cute-card flex flex-col gap-2.5 p-4">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[12px] font-black ${catMeta.pillClass}`}
                    >
                      {catMeta.emoji} {catMeta.label}
                    </span>
                    {evt.is_pinned && (
                      <span className="rounded-full bg-[#A78BFA] px-2 py-0.5 text-[11px] font-black text-white">
                        置頂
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

                <h3 className="text-[17px] leading-snug font-black text-[#3B3028]">
                  {evt.title}
                </h3>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    id={`btn-edit-event-${evt.id}`}
                    type="button"
                    onClick={() => startEditing(evt)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#EBF6FF] px-3.5 py-1.5 text-[13px] font-black text-[#1E75C9] transition active:scale-95"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    編輯
                  </button>

                  {isConfirmingDel ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[38px] rounded-full bg-[#F6F0E4] px-3 text-[13px] font-bold text-[#786B5E] transition active:scale-95"
                      >
                        取消
                      </button>
                      <button
                        id={`btn-confirm-delete-${evt.id}`}
                        type="button"
                        disabled={deletingId === evt.id}
                        onClick={() => void handleDelete(evt.id)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#FF7A7A] px-3.5 py-1.5 text-[13px] font-black text-white transition active:scale-95"
                      >
                        {deletingId === evt.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          '確定刪除'
                        )}
                      </button>
                    </div>
                  ) : (
                    <button
                      id={`btn-delete-event-${evt.id}`}
                      type="button"
                      onClick={() => setConfirmDeleteId(evt.id)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#FFF0F0] px-3.5 py-1.5 text-[13px] font-black text-[#D64545] transition active:scale-95"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      刪除
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </section>
      </div>
    </div>
  )
}
