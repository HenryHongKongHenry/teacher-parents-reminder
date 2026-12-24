import { CheckCircle2, Loader2, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthOtpModal } from './components/AuthOtpModal'
import { BottomNav } from './components/BottomNav'
import { DesktopSidebar } from './components/DesktopSidebar'
import { FilePreviewModal } from './components/FilePreviewModal'
import { LoginView } from './components/LoginView'
import { ParentAdminView } from './components/ParentAdminView'
import { ParentTermView } from './components/ParentTermView'
import { ParentTodayView } from './components/ParentTodayView'
import { ParentUploadsView } from './components/ParentUploadsView'
import { TeacherPublishView } from './components/TeacherPublishView'
import { TeacherSchoolView } from './components/TeacherSchoolView'
import { TeacherSubmissionsView } from './components/TeacherSubmissionsView'
import { TopBar } from './components/TopBar'
import { UploadSheet } from './components/UploadSheet'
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

const READ_STORAGE_KEY = 'hk-school-read-events-v2'

const EMPTY_SCHOOL_SETTINGS: SchoolSettings = {
  id: 1,
  school_name: '家校小助手',
  school_subtitle: '',
  contact_phone: '',
  school_address: '',
}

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
    EMPTY_SCHOOL_SETTINGS,
  )
  const [classes, setClasses] = useState<SchoolClass[]>([])
  const [whitelist, setWhitelist] = useState<TeacherWhitelistEntry[]>([])
  const [profiles, setProfiles] = useState<UserProfile[]>([])
  const [authProfile, setAuthProfile] = useState<UserProfile | null>(null)
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false)

  const [weather, setWeather] = useState<LiveWeatherData | null>(null)
  const [isWeatherLoading, setIsWeatherLoading] = useState(false)

  const [events, setEvents] = useState<EventItem[]>([])
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([])
  const [isAuthChecking, setIsAuthChecking] = useState(isSupabaseConfigured)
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

  const resetAuthenticatedData = useCallback(() => {
    setAuthProfile(null)
    setRole('parent')
    setSchoolSettings(EMPTY_SCHOOL_SETTINGS)
    setClasses([])
    setWhitelist([])
    setProfiles([])
    setEvents([])
    setSubmissions([])
    setDataError(null)
  }, [])

  /**
   * 嚴格登入保護：未登入（!userId）前絕不查詢任何 school_settings / classes / events / submissions
   */
  const syncSupabaseForUser = useCallback(
    async (userId: string | null, userEmail?: string) => {
      if (!isSupabaseConfigured) {
        setIsAuthChecking(false)
        return
      }

      if (!userId) {
        resetAuthenticatedData()
        setIsAuthChecking(false)
        return
      }

      setIsAuthChecking(true)
      setDataError(null)
      try {
        const [settingsRow, classRows, myProfileRow] = await Promise.all([
          fetchSchoolSettings(),
          fetchClasses(),
          fetchMyProfile(userId),
        ])

        const resolvedProfile: UserProfile = myProfileRow ?? {
          id: userId,
          email: userEmail ?? '',
          role: 'parent',
          display_name: '',
          student_name: '',
          class_id: null,
        }

        if (settingsRow) setSchoolSettings(settingsRow)
        setClasses(classRows)
        setAuthProfile(resolvedProfile)
        setRole(resolvedProfile.role)

        const [evtRows, subRows] = await Promise.all([
          fetchEvents(),
          fetchSubmissions(),
        ])
        setEvents(applyLocalReadFlags(evtRows))
        setSubmissions(subRows)

        if (resolvedProfile.role === 'teacher') {
          const [allProfiles, wlRows] = await Promise.all([
            fetchAllProfiles(),
            fetchTeacherWhitelist(),
          ])
          setProfiles(allProfiles)
          setWhitelist(wlRows)
        } else {
          setProfiles([])
          setWhitelist([])
        }
      } catch (err) {
        setDataError(
          err instanceof Error ? err.message : '未能連接資料庫，請稍後重試',
        )
      } finally {
        setIsAuthChecking(false)
      }
    },
    [applyLocalReadFlags, resetAuthenticatedData],
  )

  useEffect(() => {
    if (!supabase) return
    void supabase.auth.getSession().then(({ data }) => {
      void syncSupabaseForUser(
        data.session?.user?.id ?? null,
        data.session?.user?.email,
      )
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      void syncSupabaseForUser(
        session?.user?.id ?? null,
        session?.user?.email,
      )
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

  // Only fetch HKO weather once user is logged in
  useEffect(() => {
    if (!authProfile) return
    let cancelled = false
    void fetchHkoLiveWeather()
      .then((data) => {
        if (!cancelled) setWeather(data)
      })
      .finally(() => {
        if (!cancelled) setIsWeatherLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [authProfile])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3200)
    return () => window.clearTimeout(timer)
  }, [toast])

  const classById = useMemo(
    () => new Map(classes.map((c) => [c.id, c])),
    [classes],
  )
  const eventsById = useMemo(
    () => new Map(events.map((e) => [e.id, e])),
    [events],
  )

  const activeParentId = authProfile?.id ?? ''
  const activeParentClassId = authProfile?.class_id ?? null
  const activeStudentName =
    authProfile?.student_name || authProfile?.display_name || '小朋友'
  const activeClassName = activeParentClassId
    ? (classById.get(activeParentClassId)?.name ?? '')
    : ''

  const parentSubmissions = useMemo(
    () => submissions.filter((s) => s.parent_id === activeParentId),
    [submissions, activeParentId],
  )

  const parentProfiles = useMemo(
    () => profiles.filter((p) => p.role === 'parent'),
    [profiles],
  )

  const urgentPendingCount = useMemo(() => {
    const todayISO = getTodayISO()
    const subEventIds = new Set(parentSubmissions.map((s) => s.event_id))
    return events.filter((evt) => {
      if (evt.class_id !== null && evt.class_id !== activeParentClassId) {
        return false
      }
      if (!evt.requires_upload) return false
      if (subEventIds.has(evt.id)) return false
      return diffDaysFromToday(getEventPrimaryDate(evt), todayISO) <= 14
    }).length
  }, [events, parentSubmissions, activeParentClassId])

  const unreadAdminCount = useMemo(() => {
    return events.filter((evt) => {
      if (evt.category !== 'admin') return false
      if (evt.class_id !== null && evt.class_id !== activeParentClassId) {
        return false
      }
      return !evt.isReadByCurrentParent
    }).length
  }, [events, activeParentClassId])

  const pendingReviewCount = useMemo(
    () => submissions.filter((s) => s.status !== 'verified').length,
    [submissions],
  )

  const resolvedPreviewSubmission = useMemo(() => {
    if (!previewState) return null
    if (previewState.submission.id.startsWith('attach-')) {
      return previewState.submission
    }
    return (
      submissions.find((s) => s.id === previewState.submission.id) ??
      previewState.submission
    )
  }, [previewState, submissions])

  // Parent submission completion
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
    const dbRow = await insertSubmission({
      event_id: payload.event_id,
      parent_id: payload.parent_id,
      class_id: payload.class_id,
      student_name: payload.student_name,
      parent_note: payload.parent_note,
      file_path: payload.file_path,
      file_type: payload.file_type,
    })
    const savedRecord: SubmissionRecord = {
      ...dbRow,
      file_url: payload.file_url,
      file_name: payload.file_name,
      file_size_label: payload.file_size_label,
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
    if (!authProfile) return
    const updated = await updateMyProfile(authProfile.id, {
      display_name: authProfile.display_name,
      student_name: updates.student_name,
      class_id: updates.class_id,
    })
    setAuthProfile(updated)
    const clsName = updates.class_id
      ? classById.get(updates.class_id)?.name
      : undefined
    setToast(
      `✅ 已更新為 ${updates.student_name}${clsName ? `（${clsName}）` : ''}`,
    )
  }

  const handleSignOut = async () => {
    await signOutAuth()
    resetAuthenticatedData()
    setToast('已安全登出帳戶 👋')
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
  ) => {
    const created = await insertEvent(payload, authProfile?.id ?? null)
    setEvents((prev) => [created, ...prev])
    setToast('✨ 已即時發布至家長端！')
  }

  const handleUpdateEvent = async (
    eventId: string,
    payload: EventMutationInput,
  ) => {
    const updated = await updateEvent(eventId, payload)
    setEvents((prev) => prev.map((e) => (e.id === eventId ? updated : e)))
    setToast('✏️ 已更新事項內容')
  }

  const handleDeleteEvent = async (eventId: string) => {
    await deleteEvent(eventId)
    setEvents((prev) => prev.filter((e) => e.id !== eventId))
    setSubmissions((prev) => prev.filter((s) => s.event_id !== eventId))
    setToast('🗑️ 已刪除該事項')
  }

  const handleConfirmReceipt = async (submissionId: string) => {
    await verifySubmissionInDb(submissionId)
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
    const saved = await saveSchoolSettings(next)
    setSchoolSettings(saved)
    setToast('🌻 已更新學校基本設定')
  }

  const handleAddClass = async (name: string, academicYear: string) => {
    const created = await insertClass(name, academicYear)
    setClasses((prev) => [...prev, created])
    setToast(`📚 已新增「${name}」`)
  }

  const handleToggleClassActive = async (classId: string, nextActive: boolean) => {
    const updated = await updateClassRow(classId, { is_active: nextActive })
    setClasses((prev) => prev.map((c) => (c.id === classId ? updated : c)))
    setToast(nextActive ? `已重新啟用「${updated.name}」` : `已停用「${updated.name}」`)
  }

  const handleAddWhitelist = async (email: string, note: string) => {
    const created = await addTeacherWhitelist(email, note)
    setWhitelist((prev) => [
      created,
      ...prev.filter((w) => w.email.toLowerCase() !== email.toLowerCase()),
    ])
    setToast(`🛡️ 已將 ${email} 加入老師白名單`)
  }

  const handleRemoveWhitelist = async (email: string) => {
    await removeTeacherWhitelist(email)
    setWhitelist((prev) => prev.filter((w) => w.email !== email))
    setToast(`已移除 ${email}`)
  }

  // 1. 登入狀態檢查中（顯示通用畫面，絕不顯示學校或學生名稱）
  if (isAuthChecking) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#FFFDF7] px-4 text-center">
        <Loader2 className="h-10 w-10 animate-spin text-[#FFB830]" />
        <p className="mt-3 text-[16px] font-bold text-[#786B5E]">
          正在安全載入家校小助手…
        </p>
      </div>
    )
  }

  // 2. 未登入前（或未設定 .env）一律只顯示乾淨可愛登入頁
  if (!authProfile) {
    return (
      <LoginView
        onAuthenticated={async (userId) => {
          await syncSupabaseForUser(userId)
        }}
      />
    )
  }

  const canSwitchRole = authProfile.role === 'teacher'
  const topUserLabel =
    role === 'teacher'
      ? `${authProfile.display_name || '老師'} · 老師`
      : `${activeStudentName} 家長`

  // 3. 已登入主介面：手機版單欄 + 底部固定 Tab；電腦版 (>=768px) 左側固定 Sidebar + 右側 max-w-6xl 儀表板
  return (
    <div className="min-h-dvh bg-[#FFFDF7] md:flex">
      {/* 電腦版左側固定導覽欄 (>= 768px) */}
      <DesktopSidebar
        role={role}
        parentTab={parentTab}
        teacherTab={teacherTab}
        schoolName={schoolSettings.school_name}
        schoolSubtitle={schoolSettings.school_subtitle}
        activeClassName={activeClassName}
        userLabel={topUserLabel}
        userEmail={authProfile.email}
        canSwitchRole={canSwitchRole}
        urgentCount={urgentPendingCount}
        unreadAdminCount={unreadAdminCount}
        pendingReviewCount={pendingReviewCount}
        onRoleChange={setRole}
        onParentTabChange={setParentTab}
        onTeacherTabChange={setTeacherTab}
        onOpenProfile={() => setIsAuthModalOpen(true)}
        onSignOut={handleSignOut}
      />

      {/* 右側主內容容器（手機版全寬；電腦版自適應右側寬螢幕） */}
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        {/* 手機版頂部精簡列 (< 768px) */}
        <TopBar
          role={role}
          schoolName={schoolSettings.school_name}
          schoolSubtitle={schoolSettings.school_subtitle}
          activeClassName={activeClassName}
          userLabel={topUserLabel}
          canSwitchRole={canSwitchRole}
          onRoleChange={setRole}
          onOpenAuth={() => setIsAuthModalOpen(true)}
          onSignOut={handleSignOut}
        />

        {dataError && (
          <div className="flex items-center justify-between gap-2 border-b border-[#FFD4D4] bg-[#FFF0F0] px-4 py-2 text-[13px] font-bold text-[#D64545] md:px-8">
            <span className="truncate">{dataError}</span>
            <button
              type="button"
              onClick={() => void syncSupabaseForUser(authProfile.id, authProfile.email)}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FF7A7A] px-3 py-1 text-[12px] font-black text-white transition active:scale-95"
            >
              <RefreshCw className="h-3 w-3" />
              重試
            </button>
          </div>
        )}

        <main className="flex-1 px-4 pt-4 pb-24 md:px-8 md:py-7 md:pb-10">
          <div className="mx-auto w-full max-w-6xl">
            {role === 'parent' ? (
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
                    userEmail={authProfile.email}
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
                    showDemoClassSwitcher={false}
                    onSaveSchoolSettings={handleSaveSchoolSettings}
                    onAddClass={handleAddClass}
                    onToggleClassActive={handleToggleClassActive}
                    onAddWhitelist={handleAddWhitelist}
                    onRemoveWhitelist={handleRemoveWhitelist}
                    onChangePreviewParentClass={() => {}}
                  />
                )}
              </>
            )}
          </div>
        </main>

        {/* 手機版固定底部導覽列 (< 768px) */}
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
      </div>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-fade-in fixed right-4 bottom-24 left-4 z-50 mx-auto flex max-w-[440px] items-center gap-2.5 rounded-full bg-[#3B3028] px-5 py-3.5 text-[15px] font-bold text-white shadow-xl md:bottom-6"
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
        key={authProfile.id}
        isOpen={isAuthModalOpen}
        profile={authProfile}
        classes={classes}
        onAuthenticated={async (userId, email) => {
          await syncSupabaseForUser(userId, email)
        }}
        onProfileUpdated={(updated) => {
          setAuthProfile(updated)
          setToast('✅ 已更新個人與小朋友資料')
        }}
        onSignedOut={() => {
          resetAuthenticatedData()
          setToast('已安全登出帳戶 👋')
        }}
        onClose={() => setIsAuthModalOpen(false)}
      />
    </div>
  )
}

export default App
