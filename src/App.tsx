import {
  CheckCircle2,
  Database,
  KeyRound,
  Loader2,
  Mail,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthOtpModal } from './components/AuthOtpModal'
import { BottomNav } from './components/BottomNav'
import { FilePreviewModal } from './components/FilePreviewModal'
import { ParentAdminView } from './components/ParentAdminView'
import { ParentTermView } from './components/ParentTermView'
import { ParentTodayView } from './components/ParentTodayView'
import { ParentUploadsView } from './components/ParentUploadsView'
import { TeacherPublishView } from './components/TeacherPublishView'
import { TeacherSchoolView } from './components/TeacherSchoolView'
import { TeacherSubmissionsView } from './components/TeacherSubmissionsView'
import { TopBar } from './components/TopBar'
import { UploadSheet } from './components/UploadSheet'
import {
  DEMO_CLASSES,
  DEMO_PARENT_PROFILE_ID,
  DEMO_PROFILES,
  DEMO_SCHOOL_SETTINGS,
  DEMO_TEACHER_WHITELIST,
  createFallbackEvents,
  createFallbackSubmissions,
} from './data/mockData'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import { fetchHkoLiveWeather } from './services/hkoWeather'
import {
  addTeacherWhitelist,
  deleteEvent,
  fetchAllProfiles,
  fetchClasses,
  fetchEvents,
  fetchMyProfile,
  fetchSchoolSettings,
  fetchSubmissions,
  fetchTeacherWhitelist,
  insertClass,
  insertEvent,
  insertSubmission,
  removeTeacherWhitelist,
  saveSchoolSettings,
  sendEmailOtp,
  signOutAuth,
  updateClassRow,
  updateEvent,
  updateMyProfile,
  verifySubmissionInDb,
  type EventMutationInput,
} from './services/supabaseData'
import type {
  EventItem,
  FileType,
  LiveWeatherData,
  ParentTab,
  SchoolClass,
  SchoolSettings,
  SubmissionRecord,
  TeacherTab,
  TeacherWhitelistEntry,
  UserProfile,
  UserRole,
} from './types'
import { getEventPrimaryDate } from './types'
import { diffDaysFromToday, getTodayISO } from './utils/date'

const READ_STORAGE_KEY = 'hk-school-read-event-ids'

function loadReadEventIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(READ_STORAGE_KEY)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set()
  } catch {
    return new Set()
  }
}

function persistReadEventIds(ids: Set<string>) {
  try {
    window.localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(Array.from(ids)))
  } catch {
    // ignore storage quota errors
  }
}

export function App() {
  const [role, setRole] = useState<UserRole>('parent')
  const [parentTab, setParentTab] = useState<ParentTab>('today')
  const [teacherTab, setTeacherTab] = useState<TeacherTab>('submissions')

  const [schoolSettings, setSchoolSettings] = useState<SchoolSettings>(
    DEMO_SCHOOL_SETTINGS,
  )
  const [classes, setClasses] = useState<SchoolClass[]>(() =>
    isSupabaseConfigured ? [] : DEMO_CLASSES,
  )
  const [whitelist, setWhitelist] = useState<TeacherWhitelistEntry[]>(() =>
    isSupabaseConfigured ? [] : DEMO_TEACHER_WHITELIST,
  )
  const [profiles, setProfiles] = useState<UserProfile[]>(() =>
    isSupabaseConfigured ? [] : DEMO_PROFILES,
  )

  const [authProfile, setAuthProfile] = useState<UserProfile | null>(null)
  const [isDemoPreviewMode, setIsDemoPreviewMode] = useState(false)
  const [loginEmail, setLoginEmail] = useState('')
  const [isSendingMagicLink, setIsSendingMagicLink] = useState(false)
  const [magicLinkSentTo, setMagicLinkSentTo] = useState<string | null>(null)
  const [loginError, setLoginError] = useState<string | null>(null)
  const [demoStudentName, setDemoStudentName] = useState('陳樂天')
  const [demoParentClassId, setDemoParentClassId] = useState<string>(
    DEMO_CLASSES[0].id,
  )
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false)

  const isLiveSupabaseMode = isSupabaseConfigured && !isDemoPreviewMode

  const [weather, setWeather] = useState<LiveWeatherData | null>(null)
  const [isWeatherLoading, setIsWeatherLoading] = useState(true)

  const [events, setEvents] = useState<EventItem[]>(() =>
    isSupabaseConfigured ? [] : createFallbackEvents(),
  )
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>(() =>
    isSupabaseConfigured ? [] : createFallbackSubmissions(),
  )
  const [isDataLoading, setIsDataLoading] = useState(isSupabaseConfigured)
  const [dataError, setDataError] = useState<string | null>(null)

  const [uploadingEvent, setUploadingEvent] = useState<EventItem | null>(null)
  const [previewState, setPreviewState] = useState<{
    submission: SubmissionRecord
    noticeTitle: string
    studentLabel?: string
    allowConfirm: boolean
  } | null>(null)

  const [toast, setToast] = useState<string | null>(null)

  const applyLocalReadFlags = useCallback((rows: EventItem[]) => {
    const readIds = loadReadEventIds()
    return rows.map((evt) => ({
      ...evt,
      isReadByCurrentParent: readIds.has(evt.id),
    }))
  }, [])

  const syncSupabaseForUser = useCallback(
    async (userId: string | null) => {
      if (!isSupabaseConfigured) return
      setIsDataLoading(true)
      setDataError(null)
      try {
        const [settingsRow, classRows] = await Promise.all([
          fetchSchoolSettings(),
          fetchClasses(),
        ])
        if (settingsRow) setSchoolSettings(settingsRow)
        if (classRows.length > 0) setClasses(classRows)

        if (!userId) {
          setAuthProfile(null)
          setEvents([])
          setSubmissions([])
          return
        }

        setIsDemoPreviewMode(false)
        const myProfile = await fetchMyProfile(userId)
        setAuthProfile(myProfile)
        if (myProfile) {
          setRole(myProfile.role)
        }

        const [evtRows, subRows] = await Promise.all([
          fetchEvents(),
          fetchSubmissions(),
        ])
        setEvents(applyLocalReadFlags(evtRows))
        setSubmissions(subRows)

        if (myProfile?.role === 'teacher') {
          const [allProfiles, wlRows] = await Promise.all([
            fetchAllProfiles(),
            fetchTeacherWhitelist(),
          ])
          setProfiles(allProfiles)
          setWhitelist(wlRows)
        }
      } catch (err) {
        setDataError(
          err instanceof Error ? err.message : '未能連接 Supabase 資料庫',
        )
      } finally {
        setIsDataLoading(false)
      }
    },
    [applyLocalReadFlags],
  )

  useEffect(() => {
    if (!supabase) return
    void supabase.auth.getSession().then(({ data }) => {
      void syncSupabaseForUser(data.session?.user?.id ?? null)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      void syncSupabaseForUser(session?.user?.id ?? null)
    })
    return () => {
      listener.subscription.unsubscribe()
    }
  }, [syncSupabaseForUser])

  const handleRefreshWeather = useCallback(async () => {
    setIsWeatherLoading(true)
    try {
      const data = await fetchHkoLiveWeather()
      setWeather(data)
      setToast(
        data.isFallback
          ? '暫未能連接香港天文台，現顯示參考資訊'
          : '已更新香港天文台最新天氣 🌤️',
      )
    } finally {
      setIsWeatherLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    fetchHkoLiveWeather()
      .then((data) => {
        if (!cancelled) setWeather(data)
      })
      .finally(() => {
        if (!cancelled) setIsWeatherLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 2800)
    return () => window.clearTimeout(timer)
  }, [toast])

  const classById = useMemo(
    () => new Map(classes.map((c) => [c.id, c])),
    [classes],
  )

  const eventsById = useMemo(
    () => new Map(events.map((evt) => [evt.id, evt])),
    [events],
  )

  const activeParentId = authProfile?.id ?? DEMO_PARENT_PROFILE_ID
  const activeParentClassId = isSupabaseConfigured
    ? (authProfile?.class_id ?? classes[0]?.id ?? null)
    : demoParentClassId
  const activeStudentName = isSupabaseConfigured
    ? (authProfile?.student_name || '小朋友')
    : (authProfile?.student_name || demoStudentName)
  const activeClassName = activeParentClassId
    ? (classById.get(activeParentClassId)?.name ?? '')
    : ''

  const parentProfiles = useMemo(
    () => profiles.filter((p) => p.role === 'parent'),
    [profiles],
  )

  const parentSubmissions = useMemo(
    () => submissions.filter((s) => s.parent_id === activeParentId),
    [submissions, activeParentId],
  )

  // Urgent badge count = unsubmitted notices due within 14 days
  const urgentPendingCount = useMemo(() => {
    const todayISO = getTodayISO()
    const submittedEventIds = new Set(parentSubmissions.map((s) => s.event_id))
    return events.filter(
      (evt) =>
        (evt.class_id === null || evt.class_id === activeParentClassId) &&
        evt.requires_upload &&
        !submittedEventIds.has(evt.id) &&
        diffDaysFromToday(getEventPrimaryDate(evt), todayISO) <= 14,
    ).length
  }, [events, parentSubmissions, activeParentClassId])

  const unreadAdminCount = useMemo(() => {
    return events.filter(
      (evt) =>
        evt.category === 'admin' &&
        (evt.class_id === null || evt.class_id === activeParentClassId) &&
        !evt.isReadByCurrentParent,
    ).length
  }, [events, activeParentClassId])

  const pendingReviewCount = useMemo(
    () => submissions.filter((s) => s.status !== 'verified').length,
    [submissions],
  )

  const resolvedPreviewSubmission = useMemo(() => {
    if (!previewState) return null
    const live = submissions.find((s) => s.id === previewState.submission.id)
    return live ?? previewState.submission
  }, [previewState, submissions])

  // Parent submission handler
  const handleParentSubmitComplete = async (payload: {
    event_id: string
    parent_id: string
    class_id: string | null
    student_name: string
    parent_note: string
    file_path: string
    file_url: string
    file_type: FileType
    file_name: string
    file_size_label: string
  }) => {
    let savedRecord: SubmissionRecord

    if (isLiveSupabaseMode) {
      const dbRow = await insertSubmission({
        event_id: payload.event_id,
        parent_id: payload.parent_id,
        class_id: payload.class_id,
        student_name: payload.student_name,
        parent_note: payload.parent_note,
        file_path: payload.file_path,
        file_type: payload.file_type,
      })
      savedRecord = {
        ...dbRow,
        file_url: payload.file_url,
        file_name: payload.file_name,
        file_size_label: payload.file_size_label,
      }
    } else {
      savedRecord = {
        id: `sub-${Date.now()}`,
        event_id: payload.event_id,
        parent_id: payload.parent_id,
        class_id: payload.class_id,
        student_name: payload.student_name,
        parent_note: payload.parent_note,
        file_path: payload.file_path,
        file_url: payload.file_url,
        file_type: payload.file_type,
        status: 'submitted',
        submitted_at: new Date().toISOString(),
        file_name: payload.file_name,
        file_size_label: payload.file_size_label,
      }
    }

    setSubmissions((prev) => [
      savedRecord,
      ...prev.filter(
        (s) =>
          !(
            s.event_id === savedRecord.event_id &&
            s.parent_id === savedRecord.parent_id
          ),
      ),
    ])
    setToast('🎉 已提交（待老師確認）！')
  }

  // Update child name / switch class from 【我的上傳】
  const handleUpdateStudentProfile = async (updates: {
    student_name: string
    class_id: string | null
  }) => {
    if (isLiveSupabaseMode && authProfile) {
      const updated = await updateMyProfile(authProfile.id, {
        display_name: authProfile.display_name,
        student_name: updates.student_name,
        class_id: updates.class_id,
      })
      setAuthProfile(updated)
    } else {
      setDemoStudentName(updates.student_name)
      if (updates.class_id) setDemoParentClassId(updates.class_id)
      if (authProfile) {
        setAuthProfile({
          ...authProfile,
          student_name: updates.student_name,
          class_id: updates.class_id,
        })
      }
      setProfiles((prev) =>
        prev.map((p) =>
          p.id === DEMO_PARENT_PROFILE_ID
            ? {
                ...p,
                student_name: updates.student_name,
                class_id: updates.class_id,
              }
            : p,
        ),
      )
    }
    const clsName = updates.class_id
      ? classById.get(updates.class_id)?.name
      : undefined
    setToast(
      `✅ 已更新為 ${updates.student_name}${clsName ? `（${clsName}）` : ''}`,
    )
  }

  const handleSignOut = async () => {
    if (isLiveSupabaseMode) {
      await signOutAuth()
    }
    setAuthProfile(null)
    setIsDemoPreviewMode(false)
    setToast('已登出帳戶 👋')
  }

  const handleEnterDemoPreview = () => {
    setSchoolSettings((prev) =>
      prev.school_name ? prev : DEMO_SCHOOL_SETTINGS,
    )
    setClasses(DEMO_CLASSES)
    setWhitelist(DEMO_TEACHER_WHITELIST)
    setProfiles(DEMO_PROFILES)
    setEvents(applyLocalReadFlags(createFallbackEvents()))
    setSubmissions(createFallbackSubmissions())
    setDemoParentClassId(DEMO_CLASSES[0].id)
    setIsDemoPreviewMode(true)
    setToast('✨ 已進入試玩預覽模式！頂部可隨時切換家長／老師視角')
  }

  const handleExitDemoPreview = () => {
    setIsDemoPreviewMode(false)
    setRole('parent')
    setToast('已返回正式登入畫面 🔐')
  }

  const handleSendMagicLink = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = loginEmail.trim()
    if (!trimmed || !trimmed.includes('@')) {
      setLoginError('請輸入有效嘅電郵地址呀 ✉️')
      return
    }
    setLoginError(null)
    setIsSendingMagicLink(true)
    try {
      await sendEmailOtp(trimmed)
      setMagicLinkSentTo(trimmed)
      setToast(`✉️ 已寄出免密碼登入連結到 ${trimmed}`)
    } catch (err) {
      setLoginError(
        err instanceof Error ? err.message : '寄送登入電郵失敗，請稍後再試',
      )
    } finally {
      setIsSendingMagicLink(false)
    }
  }

  const handleToggleRead = (eventId: string) => {
    const readIds = loadReadEventIds()
    setEvents((prev) =>
      prev.map((evt) => {
        if (evt.id !== eventId) return evt
        const nextRead = !evt.isReadByCurrentParent
        if (nextRead) readIds.add(eventId)
        else readIds.delete(eventId)
        persistReadEventIds(readIds)
        setToast(nextRead ? '✅ 已標記為「已讀」' : '已重設為未讀')
        return { ...evt, isReadByCurrentParent: nextRead }
      }),
    )
  }

  const handleOpenAttachment = (evt: EventItem) => {
    if (!evt.attachment_url) return
    const isPdf = (evt.attachment_path ?? '').toLowerCase().endsWith('.pdf')
    setPreviewState({
      submission: {
        id: `attach-${evt.id}`,
        event_id: evt.id,
        parent_id: '',
        class_id: evt.class_id,
        student_name: '校方附件',
        parent_note: evt.description,
        file_path: evt.attachment_path ?? '',
        file_url: evt.attachment_url,
        file_type: isPdf ? 'pdf' : 'image',
        status: 'verified',
        submitted_at: evt.created_at,
        file_name: isPdf ? `${evt.title}.pdf` : `${evt.title}.jpg`,
      },
      noticeTitle: evt.title,
      studentLabel: '校方通告附件',
      allowConfirm: false,
    })
  }

  // Teacher CRUD handlers
  const handlePublishEvent = async (
    payload: EventMutationInput,
    previewAttachmentUrl?: string | null,
  ) => {
    const created: EventItem = isLiveSupabaseMode
      ? await insertEvent(payload, authProfile?.id ?? null)
      : {
          id: `evt-${Date.now()}`,
          ...payload,
          attachment_url: previewAttachmentUrl ?? null,
          created_by: authProfile?.id ?? 'prof-teacher-01',
          created_at: new Date().toISOString(),
          isReadByCurrentParent: false,
        }
    setEvents((prev) => [created, ...prev])
    setToast('✨ 已即時發布至家長端！')
  }

  const handleUpdateEvent = async (
    eventId: string,
    payload: EventMutationInput,
    previewAttachmentUrl?: string | null,
  ) => {
    const existing = eventsById.get(eventId)
    const updated: EventItem = isLiveSupabaseMode
      ? await updateEvent(eventId, payload)
      : {
          id: eventId,
          ...payload,
          attachment_url: previewAttachmentUrl ?? existing?.attachment_url ?? null,
          created_by: existing?.created_by ?? null,
          created_at: existing?.created_at ?? new Date().toISOString(),
          isReadByCurrentParent: existing?.isReadByCurrentParent,
        }
    setEvents((prev) => prev.map((e) => (e.id === eventId ? updated : e)))
    setToast('✏️ 已更新事項內容')
  }

  const handleDeleteEvent = async (eventId: string) => {
    if (isLiveSupabaseMode) {
      await deleteEvent(eventId)
    }
    setEvents((prev) => prev.filter((e) => e.id !== eventId))
    setSubmissions((prev) => prev.filter((s) => s.event_id !== eventId))
    setToast('🗑️ 已刪除該事項')
  }

  const handleConfirmReceipt = async (submissionId: string) => {
    if (isLiveSupabaseMode) {
      await verifySubmissionInDb(submissionId)
    }
    setSubmissions((prev) =>
      prev.map((sub) =>
        sub.id === submissionId ? { ...sub, status: 'verified' } : sub,
      ),
    )
    setToast('✅ 已標記為「老師已收妥」')
  }

  const handleSendReminder = (studentName: string, noticeTitle: string) => {
    setToast(`🔔 已發送「${noticeTitle.slice(0, 10)}…」提醒俾 ${studentName} 家長`)
  }

  const handleSaveSchoolSettings = async (next: SchoolSettings) => {
    const saved = isLiveSupabaseMode ? await saveSchoolSettings(next) : next
    setSchoolSettings(saved)
    setToast('🌻 已更新學校基本設定')
  }

  const handleAddClass = async (name: string, academicYear: string) => {
    const created: SchoolClass = isLiveSupabaseMode
      ? await insertClass(name, academicYear)
      : {
          id: `cls-${Date.now()}`,
          name,
          academic_year: academicYear,
          is_active: true,
        }
    setClasses((prev) => [...prev, created])
    setToast(`📚 已新增「${name}」`)
  }

  const handleToggleClassActive = async (classId: string, nextActive: boolean) => {
    const updated: SchoolClass = isLiveSupabaseMode
      ? await updateClassRow(classId, { is_active: nextActive })
      : {
          ...(classById.get(classId) as SchoolClass),
          is_active: nextActive,
        }
    setClasses((prev) => prev.map((c) => (c.id === classId ? updated : c)))
    setToast(nextActive ? `已重新啟用「${updated.name}」` : `已停用「${updated.name}」`)
  }

  const handleAddWhitelist = async (email: string, note: string) => {
    const created: TeacherWhitelistEntry = isLiveSupabaseMode
      ? await addTeacherWhitelist(email, note)
      : { email, note }
    setWhitelist((prev) => [
      created,
      ...prev.filter((w) => w.email.toLowerCase() !== email.toLowerCase()),
    ])
    setToast(`🛡️ 已將 ${email} 加入老師白名單`)
  }

  const handleRemoveWhitelist = async (email: string) => {
    if (isLiveSupabaseMode) {
      await removeTeacherWhitelist(email)
    }
    setWhitelist((prev) => prev.filter((w) => w.email !== email))
    setToast(`已移除 ${email}`)
  }

  const canSwitchRole = !isLiveSupabaseMode || authProfile?.role === 'teacher'
  const needsSupabaseLogin =
    isSupabaseConfigured && !authProfile && !isDemoPreviewMode && !isDataLoading

  const topUserLabel =
    role === 'teacher'
      ? `${authProfile?.display_name || '林老師'} · 老師`
      : `${activeStudentName} 家長`

  return (
    <div className="flex min-h-dvh justify-center bg-[#F6F0E4]">
      <div className="relative flex min-h-dvh w-full max-w-[480px] flex-col bg-[#FFFDF7] shadow-xl sm:border-x sm:border-[#EFE5D6]">
        <div className="sticky top-0 z-30 shadow-[0_4px_14px_-10px_rgba(120,95,65,0.22)]">
          <TopBar
            role={role}
            schoolName={schoolSettings.school_name}
            schoolSubtitle={schoolSettings.school_subtitle}
            activeClassName={activeClassName}
            userLabel={topUserLabel}
            isAuthenticated={Boolean(authProfile)}
            canSwitchRole={canSwitchRole}
            onRoleChange={setRole}
            onOpenAuth={() => setIsAuthModalOpen(true)}
          />

          {!needsSupabaseLogin && (
            <BottomNav
              role={role}
              parentTab={parentTab}
              teacherTab={teacherTab}
              urgentCount={urgentPendingCount}
              unreadAdminCount={unreadAdminCount}
              pendingReviewCount={pendingReviewCount}
              onParentTabChange={setParentTab}
              onTeacherTabChange={setTeacherTab}
            />
          )}
        </div>

        {!isSupabaseConfigured ? (
          <div className="flex items-center justify-between gap-2 border-b border-[#F3ECE1] bg-[#FFF3D6]/75 px-4 py-1.5 text-[12px] font-bold text-[#9C6500]">
            <span className="flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5 shrink-0" />
              本機示範模式 · 填妥 `.env` 即連 Supabase (`school-files`)
            </span>
          </div>
        ) : isDemoPreviewMode ? (
          <div className="flex items-center justify-between gap-2 border-b border-[#FFE3A3] bg-[#FFF3D6] px-4 py-2 text-[12px] font-bold text-[#9C6500]">
            <span className="flex items-center gap-1.5 truncate">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#D98800]" />
              試玩預覽模式（唔會改動真實資料庫）
            </span>
            <button
              id="btn-exit-demo-preview"
              type="button"
              onClick={handleExitDemoPreview}
              className="shrink-0 rounded-full bg-[#3B3028] px-3 py-1 text-[11px] font-black text-white transition active:scale-95"
            >
              返回正式登入
            </button>
          </div>
        ) : dataError ? (
          <div className="flex items-center justify-between gap-2 border-b border-[#FFD4D4] bg-[#FFF0F0] px-4 py-2 text-[12px] font-bold text-[#D64545]">
            <span className="truncate">{dataError}</span>
            <button
              type="button"
              onClick={() => void syncSupabaseForUser(authProfile?.id ?? null)}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FF7A7A] px-3 py-1 text-[11px] font-black text-white transition active:scale-95"
            >
              <RefreshCw className="h-3 w-3" />
              重試
            </button>
          </div>
        ) : null}

        <main className="flex-1 px-4 pt-4 pb-10">
          {isDataLoading ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <Loader2 className="h-9 w-9 animate-spin text-[#FFB830]" />
              <p className="mt-3 text-[16px] font-bold text-[#786B5E]">
                正在載入 {schoolSettings.school_name} 資料…
              </p>
            </div>
          ) : needsSupabaseLogin ? (
            <div className="cute-card mt-4 space-y-5 p-6 text-center">
              <div>
                <p className="text-[46px]" aria-hidden="true">
                  🌻
                </p>
                <h1 className="mt-1 text-[23px] font-black text-[#3B3028]">
                  {schoolSettings.school_name}
                </h1>
                <p className="mt-1 text-[15px] leading-relaxed font-medium text-[#786B5E]">
                  輸入電郵即收 <strong>Magic Link 免密碼登入連結</strong>，即時睇班級通告、天氣提示同交回條！
                </p>
              </div>

              {magicLinkSentTo ? (
                <div className="space-y-3 rounded-3xl border-[1.5px] border-[#BFEBD7] bg-[#EFFBF5] p-4 text-left">
                  <p className="text-[15px] leading-relaxed font-black text-[#2D7A5B]">
                    ✉️ 已寄出登入連結到 <span className="underline">{magicLinkSentTo}</span>！
                  </p>
                  <p className="text-[14px] leading-relaxed font-medium text-[#3B3028]">
                    請打開電郵直接撳 <strong>「Confirm your mail / Log in」</strong> 連結就會自動返嚟登入；如電郵附有 6 位驗證碼亦可直接輸入。
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsAuthModalOpen(true)}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#52C498] px-4 py-2 text-[14px] font-black text-white transition active:scale-95"
                    >
                      <KeyRound className="h-4 w-4" />
                      輸入 6 位驗證碼
                    </button>
                    <button
                      type="button"
                      onClick={() => setMagicLinkSentTo(null)}
                      className="inline-flex min-h-[40px] items-center justify-center rounded-full bg-white px-4 py-2 text-[14px] font-bold text-[#786B5E] ring-1 ring-[#F3ECE1] transition active:scale-95"
                    >
                      改用其他電郵
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={(e) => void handleSendMagicLink(e)}
                  className="space-y-3 text-left"
                >
                  <label
                    htmlFor="welcome-login-email"
                    className="block text-[14px] font-black text-[#3B3028]"
                  >
                    家長或老師電郵地址
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-[#9C8F82]" />
                    <input
                      id="welcome-login-email"
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="例：parent@gmail.com"
                      className="w-full rounded-2xl border-2 border-[#F3ECE1] bg-[#FFFDF7] py-3.5 pr-4 pl-11 text-[16px] font-bold text-[#3B3028] focus:border-[#FFB830] focus:bg-white focus:outline-none"
                    />
                  </div>

                  {loginError && (
                    <p
                      role="alert"
                      className="rounded-2xl bg-[#FFF0F0] px-3.5 py-2.5 text-[14px] font-bold text-[#D64545]"
                    >
                      {loginError}
                    </p>
                  )}

                  <button
                    id="btn-send-magic-link"
                    type="submit"
                    disabled={isSendingMagicLink}
                    className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full bg-[#FFB830] px-5 py-3 text-[17px] font-black text-[#3B3028] shadow-sm transition active:scale-95 hover:bg-[#F5A815] disabled:opacity-60"
                  >
                    {isSendingMagicLink ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <Mail className="h-5 w-5" />
                    )}
                    寄送 Magic Link 免密碼登入
                  </button>
                </form>
              )}

              <div className="relative py-1">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-[#F3ECE1]" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-white px-3 text-[13px] font-bold text-[#9C8F82]">
                    未收 Email 都可以即刻體驗
                  </span>
                </div>
              </div>

              <button
                id="btn-enter-demo-preview"
                type="button"
                onClick={handleEnterDemoPreview}
                className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full border-2 border-[#FFB830] bg-[#FFF3D6] px-5 py-3 text-[16px] font-black text-[#9C6500] shadow-xs transition active:scale-95 hover:bg-[#FFE8B3]"
              >
                <Sparkles className="h-5 w-5 text-[#D98800]" />
                先試玩看看（家長／老師預覽模式）
              </button>
            </div>
          ) : role === 'parent' ? (
            <>
              {parentTab === 'today' && (
                <ParentTodayView
                  weather={weather}
                  isWeatherLoading={isWeatherLoading}
                  onRefreshWeather={() => void handleRefreshWeather()}
                  userId={activeParentId}
                  currentClassId={activeParentClassId}
                  classById={classById}
                  onNotify={(msg) => setToast(msg)}
                  events={events}
                  parentSubmissions={parentSubmissions}
                  onOpenUpload={(evt) => setUploadingEvent(evt)}
                  onOpenAttachment={handleOpenAttachment}
                  onGoToUploads={() => setParentTab('uploads')}
                />
              )}

              {parentTab === 'term' && (
                <ParentTermView
                  currentClassId={activeParentClassId}
                  classById={classById}
                  events={events}
                  parentSubmissions={parentSubmissions}
                  onOpenUpload={(evt) => setUploadingEvent(evt)}
                  onOpenAttachment={handleOpenAttachment}
                />
              )}

              {parentTab === 'admin' && (
                <ParentAdminView
                  schoolSettings={schoolSettings}
                  currentClassId={activeParentClassId}
                  classById={classById}
                  events={events}
                  onOpenAttachment={handleOpenAttachment}
                  onToggleRead={handleToggleRead}
                />
              )}

              {parentTab === 'uploads' && (
                <ParentUploadsView
                  userId={activeParentId}
                  studentName={activeStudentName}
                  currentClassId={activeParentClassId}
                  classes={classes}
                  userEmail={authProfile?.email ?? null}
                  submissions={parentSubmissions}
                  eventsById={eventsById}
                  onUpdateStudentProfile={handleUpdateStudentProfile}
                  onSignOut={handleSignOut}
                  onNotify={(msg) => setToast(msg)}
                  onPreview={(sub, noticeTitle) =>
                    setPreviewState({
                      submission: sub,
                      noticeTitle,
                      allowConfirm: false,
                    })
                  }
                />
              )}
            </>
          ) : (
            <>
              {teacherTab === 'submissions' && (
                <TeacherSubmissionsView
                  classes={classes}
                  classById={classById}
                  events={events}
                  parentProfiles={parentProfiles}
                  submissions={submissions}
                  onPreviewSubmission={(sub, noticeTitle, studentLabel) =>
                    setPreviewState({
                      submission: sub,
                      noticeTitle,
                      studentLabel,
                      allowConfirm: true,
                    })
                  }
                  onConfirmReceipt={handleConfirmReceipt}
                  onSendReminder={handleSendReminder}
                />
              )}

              {teacherTab === 'manage' && (
                <TeacherPublishView
                  classes={classes}
                  classById={classById}
                  events={events}
                  onPublishEvent={handlePublishEvent}
                  onUpdateEvent={handleUpdateEvent}
                  onDeleteEvent={handleDeleteEvent}
                />
              )}

              {teacherTab === 'school' && (
                <TeacherSchoolView
                  key={`${schoolSettings.school_name}-${schoolSettings.updated_at ?? ''}`}
                  schoolSettings={schoolSettings}
                  classes={classes}
                  whitelist={whitelist}
                  previewParentClassId={activeParentClassId}
                  showDemoClassSwitcher={!isLiveSupabaseMode}
                  onSaveSchoolSettings={handleSaveSchoolSettings}
                  onAddClass={handleAddClass}
                  onToggleClassActive={handleToggleClassActive}
                  onAddWhitelist={handleAddWhitelist}
                  onRemoveWhitelist={handleRemoveWhitelist}
                  onChangePreviewParentClass={(clsId) => {
                    setDemoParentClassId(clsId)
                    setToast(
                      `已切換家長模式預覽班別為 ${classById.get(clsId)?.name ?? ''}`,
                    )
                  }}
                />
              )}
            </>
          )}
        </main>

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="animate-fade-in fixed right-4 bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-4 z-50 mx-auto flex max-w-[440px] items-center gap-2.5 rounded-full bg-[#3B3028] px-5 py-3.5 text-[15px] font-bold text-white shadow-xl"
          >
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#52C498]" />
            <span>{toast}</span>
          </div>
        )}

        <UploadSheet
          key={uploadingEvent?.id ?? 'upload-closed'}
          event={uploadingEvent}
          parentId={activeParentId}
          classId={activeParentClassId}
          studentName={activeStudentName}
          isDemoPreview={isDemoPreviewMode}
          onClose={() => setUploadingEvent(null)}
          onSubmitComplete={handleParentSubmitComplete}
        />

        <FilePreviewModal
          key={resolvedPreviewSubmission?.id ?? 'preview-closed'}
          submission={resolvedPreviewSubmission}
          noticeTitle={previewState?.noticeTitle ?? ''}
          studentLabel={previewState?.studentLabel}
          isAttachment={Boolean(previewState?.submission.id.startsWith('attach-'))}
          canTeacherConfirm={Boolean(previewState?.allowConfirm && role === 'teacher')}
          onConfirmReceipt={handleConfirmReceipt}
          onClose={() => setPreviewState(null)}
        />

        <AuthOtpModal
          key={authProfile?.id ?? 'logged-out'}
          isOpen={isAuthModalOpen}
          profile={authProfile}
          classes={classes}
          onAuthenticated={async (userId, email) => {
            if (isSupabaseConfigured) {
              await syncSupabaseForUser(userId)
            } else {
              const isWhitelisted = whitelist.some(
                (w) => w.email.toLowerCase() === email.toLowerCase(),
              )
              setAuthProfile({
                id: userId,
                email,
                role: isWhitelisted ? 'teacher' : 'parent',
                display_name: isWhitelisted ? '林老師' : '陳爸爸',
                student_name: isWhitelisted ? '' : demoStudentName,
                class_id: activeParentClassId,
              })
              if (isWhitelisted) setRole('teacher')
            }
            setToast(`🔐 歡迎返來！已登入 ${email}`)
          }}
          onProfileUpdated={(updated) => {
            setAuthProfile(updated)
            setToast('✅ 已更新個人與小朋友檔案')
          }}
          onSignedOut={() => {
            setAuthProfile(null)
            setToast('已登出帳戶 👋')
          }}
          onClose={() => setIsAuthModalOpen(false)}
        />
      </div>
    </div>
  )
}

export default App
