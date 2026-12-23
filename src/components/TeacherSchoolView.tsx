import { Check, Loader2, Mail, Plus, Power, ShieldCheck, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type {
  SchoolClass,
  SchoolSettings,
  TeacherWhitelistEntry,
} from '../types'

interface TeacherSchoolViewProps {
  schoolSettings: SchoolSettings
  classes: SchoolClass[]
  whitelist: TeacherWhitelistEntry[]
  previewParentClassId: string | null
  showDemoClassSwitcher: boolean
  onSaveSchoolSettings: (next: SchoolSettings) => Promise<void>
  onAddClass: (name: string, academicYear: string) => Promise<void>
  onToggleClassActive: (classId: string, nextActive: boolean) => Promise<void>
  onAddWhitelist: (email: string, note: string) => Promise<void>
  onRemoveWhitelist: (email: string) => Promise<void>
  onChangePreviewParentClass: (classId: string) => void
}

export function TeacherSchoolView({
  schoolSettings,
  classes,
  whitelist,
  previewParentClassId,
  showDemoClassSwitcher,
  onSaveSchoolSettings,
  onAddClass,
  onToggleClassActive,
  onAddWhitelist,
  onRemoveWhitelist,
  onChangePreviewParentClass,
}: TeacherSchoolViewProps) {
  const [schoolName, setSchoolName] = useState(schoolSettings.school_name)
  const [schoolSubtitle, setSchoolSubtitle] = useState(
    schoolSettings.school_subtitle,
  )
  const [contactPhone, setContactPhone] = useState(schoolSettings.contact_phone)
  const [schoolAddress, setSchoolAddress] = useState(
    schoolSettings.school_address,
  )

  const [newClassName, setNewClassName] = useState('')
  const [academicYear, setAcademicYear] = useState('2026-2027')

  const [teacherEmail, setTeacherEmail] = useState('')
  const [teacherNote, setTeacherNote] = useState('')

  const [isSaving, setIsSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const handleSaveSchool = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!schoolName.trim()) {
      setErrorMsg('請輸入學校名稱呀 🏫')
      return
    }
    setErrorMsg('')
    setIsSaving(true)
    try {
      await onSaveSchoolSettings({
        ...schoolSettings,
        school_name: schoolName.trim(),
        school_subtitle: schoolSubtitle.trim(),
        contact_phone: contactPhone.trim(),
        school_address: schoolAddress.trim(),
      })
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '儲存失敗')
    } finally {
      setIsSaving(false)
    }
  }

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = newClassName.trim()
    if (!trimmed) return
    if (classes.some((c) => c.name === trimmed)) {
      setErrorMsg(`「${trimmed}」已經喺班級表入面啦`)
      return
    }
    setErrorMsg('')
    setIsSaving(true)
    try {
      await onAddClass(trimmed, academicYear.trim() || '2026-2027')
      setNewClassName('')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '新增班級失敗')
    } finally {
      setIsSaving(false)
    }
  }

  const handleAddTeacher = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = teacherEmail.trim().toLowerCase()
    if (!trimmed || !trimmed.includes('@')) {
      setErrorMsg('請輸入有效嘅老師電郵地址')
      return
    }
    setErrorMsg('')
    setIsSaving(true)
    try {
      await onAddWhitelist(trimmed, teacherNote.trim())
      setTeacherEmail('')
      setTeacherNote('')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '新增白名單失敗')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-5 pb-4">
      <h1 className="text-[22px] font-black text-[#3B3028]">🏫 學校與班級設定</h1>

      {errorMsg && (
        <p className="rounded-2xl bg-[#FFF0F0] px-4 py-3 text-[14px] font-bold text-[#D64545]">
          {errorMsg}
        </p>
      )}

      {/* 1. 學校基本設定 (`public.school_settings`) */}
      <form
        onSubmit={(e) => void handleSaveSchool(e)}
        className="cute-card space-y-3.5 p-5"
      >
        <h2 className="text-[17px] font-black text-[#3B3028]">
          🌻 學校基本資料
        </h2>

        <div>
          <label
            htmlFor="school-name-input"
            className="mb-1 block text-[14px] font-black text-[#786B5E]"
          >
            學校名稱
          </label>
          <input
            id="school-name-input"
            type="text"
            disabled={isSaving}
            value={schoolName}
            onChange={(e) => setSchoolName(e.target.value)}
            className="w-full rounded-2xl border-2 border-[#F3ECE1] bg-[#FFFDF7] px-4 py-2.5 text-[16px] font-bold text-[#3B3028] focus:border-[#FFB830] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="school-subtitle-input"
              className="mb-1 block text-[14px] font-black text-[#786B5E]"
            >
              副標題／標語
            </label>
            <input
              id="school-subtitle-input"
              type="text"
              disabled={isSaving}
              value={schoolSubtitle}
              onChange={(e) => setSchoolSubtitle(e.target.value)}
              className="w-full rounded-2xl border-2 border-[#F3ECE1] bg-[#FFFDF7] px-3.5 py-2.5 text-[15px] font-bold text-[#3B3028] focus:border-[#FFB830] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="school-phone-input"
              className="mb-1 block text-[14px] font-black text-[#786B5E]"
            >
              聯絡電話
            </label>
            <input
              id="school-phone-input"
              type="text"
              disabled={isSaving}
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className="w-full rounded-2xl border-2 border-[#F3ECE1] bg-[#FFFDF7] px-3.5 py-2.5 text-[15px] font-bold text-[#3B3028] focus:border-[#FFB830] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="school-address-input"
            className="mb-1 block text-[14px] font-black text-[#786B5E]"
          >
            學校地址（選填）
          </label>
          <input
            id="school-address-input"
            type="text"
            disabled={isSaving}
            value={schoolAddress}
            onChange={(e) => setSchoolAddress(e.target.value)}
            placeholder="例：九龍城太陽道 88 號地下"
            className="w-full rounded-2xl border-2 border-[#F3ECE1] bg-[#FFFDF7] px-4 py-2.5 text-[15px] font-bold text-[#3B3028] focus:border-[#FFB830] focus:bg-white focus:outline-none"
          />
        </div>

        <button
          id="btn-save-school-name"
          type="submit"
          disabled={isSaving}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#FFB830] px-5 py-2.5 text-[16px] font-black text-[#3B3028] shadow-xs transition active:scale-95 hover:bg-[#F5A815] disabled:opacity-60"
        >
          {isSaving ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Check className="h-5 w-5" strokeWidth={2.6} />
          )}
          儲存學校設定
        </button>
      </form>

      {/* 2. 班級管理 (`public.classes` — 新增 / 停用 / 啟用) */}
      <div className="cute-card space-y-4 p-5">
        <div>
          <h2 className="text-[17px] font-black text-[#3B3028]">
            📚 班級管理（{classes.filter((c) => c.is_active).length} 班啟用中）
          </h2>
          <p className="mt-0.5 text-[14px] font-medium text-[#786B5E]">
            可隨時新增班級，或喺新學年一鍵停用舊班級。
          </p>
        </div>

        <form onSubmit={(e) => void handleAddClass(e)} className="space-y-2">
          <div className="flex gap-2">
            <input
              id="new-class-input"
              type="text"
              disabled={isSaving}
              value={newClassName}
              onChange={(e) => setNewClassName(e.target.value)}
              placeholder="班級名，例：K1B 雲朵班"
              className="min-w-0 flex-1 rounded-full border-2 border-[#F3ECE1] bg-[#FFFDF7] px-4 py-2.5 text-[15px] font-bold text-[#3B3028] focus:border-[#FFB830] focus:bg-white focus:outline-none"
            />
            <input
              type="text"
              disabled={isSaving}
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              aria-label="學年"
              className="w-28 shrink-0 rounded-full border-2 border-[#F3ECE1] bg-[#FFFDF7] px-3 py-2.5 text-center text-[13px] font-bold text-[#786B5E] focus:border-[#FFB830] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            id="btn-add-class"
            type="submit"
            disabled={isSaving || !newClassName.trim()}
            className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-[#52C498] px-4 py-2 text-[15px] font-black text-white shadow-xs transition active:scale-95 disabled:opacity-50"
          >
            <Plus className="h-4.5 w-4.5" strokeWidth={2.6} />
            新增班級
          </button>
        </form>

        <div className="space-y-2">
          {classes.map((cls) => (
            <div
              key={cls.id}
              className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 ${
                cls.is_active
                  ? 'border-[#F3ECE1] bg-[#FFFDF7]'
                  : 'border-[#EBE5DB] bg-[#F6F0E4]/60 opacity-75'
              }`}
            >
              <div className="min-w-0">
                <p className="truncate text-[16px] font-black text-[#3B3028]">
                  {cls.name}
                </p>
                <p className="text-[12px] font-bold text-[#786B5E]">
                  {cls.academic_year} · {cls.is_active ? '啟用中' : '已停用'}
                </p>
              </div>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void onToggleClassActive(cls.id, !cls.is_active)}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-black transition active:scale-95 ${
                  cls.is_active
                    ? 'bg-[#FFF0F0] text-[#D64545]'
                    : 'bg-[#EFFBF5] text-[#2D7A5B]'
                }`}
              >
                <Power className="h-3.5 w-3.5" />
                {cls.is_active ? '停用' : '啟用'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 3. 老師 Email 白名單 (`public.teacher_whitelist`) */}
      <div className="cute-card space-y-3.5 p-5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5.5 w-5.5 text-[#A78BFA]" />
          <h2 className="text-[17px] font-black text-[#3B3028]">
            老師 Email 白名單
          </h2>
        </div>
        <p className="text-[14px] font-medium text-[#786B5E]">
          加入名單嘅電郵首次用 Email OTP 登入時，會自動獲得老師權限。
        </p>

        <form onSubmit={(e) => void handleAddTeacher(e)} className="space-y-2">
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#9C8F82]" />
            <input
              id="whitelist-email-input"
              type="email"
              disabled={isSaving}
              value={teacherEmail}
              onChange={(e) => setTeacherEmail(e.target.value)}
              placeholder="teacher@school.edu.hk"
              className="w-full rounded-full border-2 border-[#F3ECE1] bg-[#FFFDF7] py-2.5 pr-4 pl-10 text-[15px] font-bold text-[#3B3028] focus:border-[#A78BFA] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              disabled={isSaving}
              value={teacherNote}
              onChange={(e) => setTeacherNote(e.target.value)}
              placeholder="備註（例：K2A 班主任）"
              className="min-w-0 flex-1 rounded-full border-2 border-[#F3ECE1] bg-[#FFFDF7] px-4 py-2 text-[14px] font-bold text-[#3B3028] focus:border-[#A78BFA] focus:bg-white focus:outline-none"
            />
            <button
              id="btn-add-whitelist"
              type="submit"
              disabled={isSaving || !teacherEmail.trim()}
              className="shrink-0 rounded-full bg-[#A78BFA] px-4 py-2 text-[14px] font-black text-white shadow-xs transition active:scale-95 disabled:opacity-50"
            >
              加入白名單
            </button>
          </div>
        </form>

        <div className="space-y-2">
          {whitelist.map((entry) => (
            <div
              key={entry.email}
              className="flex items-center justify-between gap-2 rounded-2xl border border-[#F3ECE1] bg-[#FFFDF7] px-3.5 py-2.5"
            >
              <div className="min-w-0">
                <p className="truncate text-[14px] font-black text-[#3B3028]">
                  {entry.email}
                </p>
                {entry.note && (
                  <p className="text-[12px] font-bold text-[#786B5E]">
                    {entry.note}
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label={`移除 ${entry.email}`}
                disabled={isSaving}
                onClick={() => void onRemoveWhitelist(entry.email)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFF0F0] text-[#D64545] transition active:scale-95"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 4. 示範模式：切換家長預覽班級 */}
      {showDemoClassSwitcher && (
        <div className="cute-card space-y-3 p-5">
          <h2 className="text-[16px] font-black text-[#3B3028]">
            👀 測試切換：家長模式預覽班級
          </h2>
          <div className="flex flex-wrap gap-2">
            {classes
              .filter((c) => c.is_active)
              .map((cls) => (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => onChangePreviewParentClass(cls.id)}
                  className={`rounded-full px-4 py-2 text-[14px] font-black transition active:scale-95 ${
                    previewParentClassId === cls.id
                      ? 'bg-[#A78BFA] text-white shadow-xs'
                      : 'border border-[#F3ECE1] bg-[#FFFDF7] text-[#3B3028]'
                  }`}
                >
                  {cls.name}
                </button>
              ))}
          </div>
        </div>
      )}
    </div>
  )
}
