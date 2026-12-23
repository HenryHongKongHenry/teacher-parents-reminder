import {
  STORAGE_BUCKET,
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
  isSupabaseConfigured,
  supabase,
} from '../lib/supabase'
import type {
  EventCategory,
  EventItem,
  FileType,
  PushSubscriptionRecord,
  SchoolClass,
  SchoolSettings,
  SubmissionRecord,
  TeacherWhitelistEntry,
  UserProfile,
} from '../types'

export interface EventMutationInput {
  class_id: string | null
  title: string
  description: string
  category: EventCategory
  event_date: string | null
  due_date: string | null
  requires_upload: boolean
  attachment_path: string | null
  is_pinned: boolean
}

export interface CreateSubmissionInput {
  event_id: string
  parent_id: string
  class_id: string | null
  student_name: string
  parent_note: string
  file_path: string
  file_type: FileType
}

// =============================================================================
// Auth (Supabase Email OTP)
// =============================================================================
export async function sendEmailOtp(email: string): Promise<void> {
  if (!supabase) {
    throw new Error('請先設定 Supabase `.env` 以使用電郵免密碼登入')
  }
  const emailRedirectTo =
    typeof window !== 'undefined' ? window.location.origin : undefined
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: true,
      emailRedirectTo,
    },
  })
  if (error) {
    throw new Error(`發送登入電郵失敗：${error.message}`)
  }
}

export async function verifyEmailOtp(email: string, token: string): Promise<string> {
  if (!supabase) throw new Error('Supabase 未設定')
  const { data, error } = await supabase.auth.verifyOtp({
    email,
    token,
    type: 'email',
  })
  if (error || !data.user) {
    throw new Error(`驗證碼不正確或已過期：${error?.message ?? ''}`)
  }
  return data.user.id
}

export async function signOutAuth(): Promise<void> {
  if (!supabase) return
  await supabase.auth.signOut()
}

// =============================================================================
// Profiles (`public.profiles`)
// =============================================================================
export async function fetchMyProfile(userId: string): Promise<UserProfile | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, role, display_name, student_name, class_id, created_at')
    .eq('id', userId)
    .maybeSingle()

  if (error || !data) return null
  return {
    id: data.id,
    email: data.email,
    role: data.role,
    display_name: data.display_name ?? '',
    student_name: data.student_name ?? '',
    class_id: data.class_id ?? null,
    created_at: data.created_at,
  }
}

export async function fetchAllProfiles(): Promise<UserProfile[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, role, display_name, student_name, class_id, created_at')
    .order('student_name', { ascending: true })

  if (error || !data) return []
  return data.map((row) => ({
    id: row.id,
    email: row.email,
    role: row.role,
    display_name: row.display_name ?? '',
    student_name: row.student_name ?? '',
    class_id: row.class_id ?? null,
    created_at: row.created_at,
  }))
}

export async function updateMyProfile(
  userId: string,
  updates: { display_name: string; student_name: string; class_id: string | null },
): Promise<UserProfile> {
  if (!supabase) throw new Error('Supabase 未設定')
  const { data, error } = await supabase
    .from('profiles')
    .update({
      display_name: updates.display_name,
      student_name: updates.student_name,
      class_id: updates.class_id,
    })
    .eq('id', userId)
    .select('id, email, role, display_name, student_name, class_id, created_at')
    .single()

  if (error || !data) {
    throw new Error(`更新個人資料失敗：${error?.message ?? '未知錯誤'}`)
  }

  return {
    id: data.id,
    email: data.email,
    role: data.role,
    display_name: data.display_name ?? '',
    student_name: data.student_name ?? '',
    class_id: data.class_id ?? null,
    created_at: data.created_at,
  }
}

// =============================================================================
// School Settings (`public.school_settings`)
// =============================================================================
export async function fetchSchoolSettings(): Promise<SchoolSettings | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('school_settings')
    .select('id, school_name, school_subtitle, contact_phone, school_address, updated_at')
    .eq('id', 1)
    .maybeSingle()

  if (error || !data) return null
  return {
    id: data.id,
    school_name: data.school_name ?? '開心太陽幼稚園',
    school_subtitle: data.school_subtitle ?? '家校小助手 🌻',
    contact_phone: data.contact_phone ?? '',
    school_address: data.school_address ?? '',
    updated_at: data.updated_at,
  }
}

export async function saveSchoolSettings(settings: SchoolSettings): Promise<SchoolSettings> {
  if (!supabase) throw new Error('Supabase 未設定')
  const { data, error } = await supabase
    .from('school_settings')
    .upsert({
      id: 1,
      school_name: settings.school_name,
      school_subtitle: settings.school_subtitle,
      contact_phone: settings.contact_phone,
      school_address: settings.school_address,
      updated_at: new Date().toISOString(),
    })
    .select('id, school_name, school_subtitle, contact_phone, school_address, updated_at')
    .single()

  if (error || !data) {
    throw new Error(`儲存學校設定失敗：${error?.message ?? '未知錯誤'}`)
  }
  return {
    id: data.id,
    school_name: data.school_name,
    school_subtitle: data.school_subtitle ?? '',
    contact_phone: data.contact_phone ?? '',
    school_address: data.school_address ?? '',
    updated_at: data.updated_at,
  }
}

// =============================================================================
// Classes (`public.classes`)
// =============================================================================
export async function fetchClasses(): Promise<SchoolClass[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('classes')
    .select('id, name, academic_year, is_active, created_at')
    .order('created_at', { ascending: true })

  if (error || !data) return []
  return data as SchoolClass[]
}

export async function insertClass(
  name: string,
  academicYear = '2026-2027',
): Promise<SchoolClass> {
  if (!supabase) throw new Error('Supabase 未設定')
  const { data, error } = await supabase
    .from('classes')
    .insert({ name, academic_year: academicYear, is_active: true })
    .select('id, name, academic_year, is_active, created_at')
    .single()

  if (error || !data) {
    throw new Error(`新增班級失敗：${error?.message ?? '未知錯誤'}`)
  }
  return data as SchoolClass
}

export async function updateClassRow(
  classId: string,
  updates: { name?: string; academic_year?: string; is_active?: boolean },
): Promise<SchoolClass> {
  if (!supabase) throw new Error('Supabase 未設定')
  const { data, error } = await supabase
    .from('classes')
    .update(updates)
    .eq('id', classId)
    .select('id, name, academic_year, is_active, created_at')
    .single()

  if (error || !data) {
    throw new Error(`更新班級失敗：${error?.message ?? '未知錯誤'}`)
  }
  return data as SchoolClass
}

// =============================================================================
// Teacher Whitelist (`public.teacher_whitelist`)
// =============================================================================
export async function fetchTeacherWhitelist(): Promise<TeacherWhitelistEntry[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('teacher_whitelist')
    .select('email, note, created_at')
    .order('created_at', { ascending: false })

  if (error || !data) return []
  return data.map((row) => ({
    email: row.email,
    note: row.note ?? '',
    created_at: row.created_at,
  }))
}

export async function addTeacherWhitelist(
  email: string,
  note: string,
): Promise<TeacherWhitelistEntry> {
  if (!supabase) throw new Error('Supabase 未設定')
  const normalized = email.trim().toLowerCase()
  const { data, error } = await supabase
    .from('teacher_whitelist')
    .upsert({ email: normalized, note: note.trim() })
    .select('email, note, created_at')
    .single()

  if (error || !data) {
    throw new Error(`新增老師白名單失敗：${error?.message ?? '未知錯誤'}`)
  }
  return { email: data.email, note: data.note ?? '', created_at: data.created_at }
}

export async function removeTeacherWhitelist(email: string): Promise<void> {
  if (!supabase) throw new Error('Supabase 未設定')
  const { error } = await supabase
    .from('teacher_whitelist')
    .delete()
    .eq('email', email)
  if (error) {
    throw new Error(`移除白名單失敗：${error.message}`)
  }
}

// =============================================================================
// Private Storage Helpers (`notice-uploads`)
// =============================================================================
export async function resolvePrivateFileUrl(filePathOrUrl: string | null): Promise<string | null> {
  if (!filePathOrUrl) return null
  if (
    !supabase ||
    filePathOrUrl.startsWith('http://') ||
    filePathOrUrl.startsWith('https://') ||
    filePathOrUrl.startsWith('data:') ||
    filePathOrUrl.startsWith('blob:')
  ) {
    return filePathOrUrl
  }

  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(filePathOrUrl, 3600)

  if (error || !data?.signedUrl) {
    return null
  }
  return data.signedUrl
}

/**
 * Upload compressed photo or PDF to Private Storage (`school-files`) with live XHR progress.
 * Path format for parent submissions: `submissions/{event_id}/{user_id}_{timestamp}.{ext}`
 * Path format for teacher attachments: `attachments/{timestamp}_{rand}.{ext}`
 */
export async function uploadFileToPrivateStorage(
  file: File,
  pathConfig:
    | { kind: 'submission'; eventId: string; userId: string }
    | { kind: 'attachment' },
  onProgress: (percent: number) => void,
): Promise<{ filePath: string; signedUrl: string }> {
  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
  const ext = isPdf ? 'pdf' : 'jpg'
  const ts = Date.now()
  const rand = Math.random().toString(36).slice(2, 6)

  const filePath =
    pathConfig.kind === 'submission'
      ? `submissions/${pathConfig.eventId}/${pathConfig.userId}_${ts}.${ext}`
      : `attachments/${ts}_${rand}.${ext}`

  if (!isSupabaseConfigured || !supabase) {
    return new Promise((resolve) => {
      let pct = 15
      onProgress(pct)
      const timer = window.setInterval(() => {
        pct = Math.min(100, pct + 28)
        onProgress(pct)
        if (pct >= 100) {
          window.clearInterval(timer)
          const blobUrl = URL.createObjectURL(file)
          resolve({ filePath, signedUrl: blobUrl })
        }
      }, 120)
    })
  }

  const sessionRes = await supabase.auth.getSession()
  const bearerToken = sessionRes.data.session?.access_token
  if (!bearerToken) {
    throw new Error('請先用電郵驗證碼登入，先可以上載檔案到 Private Storage')
  }

  const uploadEndpoint = `${SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/${STORAGE_BUCKET}/${filePath}`

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', uploadEndpoint, true)
    xhr.setRequestHeader('apikey', SUPABASE_ANON_KEY)
    xhr.setRequestHeader('Authorization', `Bearer ${bearerToken}`)
    xhr.setRequestHeader('x-upsert', 'true')
    xhr.setRequestHeader(
      'Content-Type',
      file.type || (isPdf ? 'application/pdf' : 'image/jpeg'),
    )

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100))
        onProgress(pct)
      }
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100)
        resolve()
      } else {
        let message = `上傳失敗（HTTP ${xhr.status}）`
        try {
          const errJson = JSON.parse(xhr.responseText) as { message?: string }
          if (errJson.message) message = `上傳失敗：${errJson.message}`
        } catch {
          // ignore
        }
        reject(new Error(message))
      }
    }

    xhr.onerror = () => reject(new Error('網絡連線中斷，檔案上傳失敗，請重試'))
    xhr.send(file)
  })

  const signedUrl = (await resolvePrivateFileUrl(filePath)) ?? filePath
  return { filePath, signedUrl }
}

// =============================================================================
// Events (`public.events`)
// =============================================================================
export async function fetchEvents(): Promise<EventItem[]> {
  if (!supabase) throw new Error('Supabase 未設定')

  const { data, error } = await supabase
    .from('events')
    .select(
      'id, class_id, title, description, category, event_date, due_date, requires_upload, attachment_path, is_pinned, created_by, created_at',
    )
    .order('is_pinned', { ascending: false })
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(`載入學期事項失敗：${error.message}`)
  }

  const rows = (data ?? []) as Array<
    Omit<EventItem, 'description' | 'attachment_url'> & { description: string | null }
  >

  return Promise.all(
    rows.map(async (row) => ({
      ...row,
      description: row.description ?? '',
      attachment_url: await resolvePrivateFileUrl(row.attachment_path),
    })),
  )
}

export async function insertEvent(
  input: EventMutationInput,
  createdBy: string | null,
): Promise<EventItem> {
  if (!supabase) throw new Error('Supabase 未設定')

  const { data, error } = await supabase
    .from('events')
    .insert({
      class_id: input.class_id,
      title: input.title,
      description: input.description,
      category: input.category,
      event_date: input.event_date,
      due_date: input.due_date,
      requires_upload: input.requires_upload,
      attachment_path: input.attachment_path,
      is_pinned: input.is_pinned,
      created_by: createdBy,
    })
    .select(
      'id, class_id, title, description, category, event_date, due_date, requires_upload, attachment_path, is_pinned, created_by, created_at',
    )
    .single()

  if (error || !data) {
    throw new Error(`發布失敗：${error?.message ?? '未知錯誤'}`)
  }

  return {
    ...data,
    description: data.description ?? '',
    attachment_url: await resolvePrivateFileUrl(data.attachment_path),
  } as EventItem
}

export async function updateEvent(
  eventId: string,
  input: EventMutationInput,
): Promise<EventItem> {
  if (!supabase) throw new Error('Supabase 未設定')

  const { data, error } = await supabase
    .from('events')
    .update({
      class_id: input.class_id,
      title: input.title,
      description: input.description,
      category: input.category,
      event_date: input.event_date,
      due_date: input.due_date,
      requires_upload: input.requires_upload,
      attachment_path: input.attachment_path,
      is_pinned: input.is_pinned,
    })
    .eq('id', eventId)
    .select(
      'id, class_id, title, description, category, event_date, due_date, requires_upload, attachment_path, is_pinned, created_by, created_at',
    )
    .single()

  if (error || !data) {
    throw new Error(`更新失敗：${error?.message ?? '未知錯誤'}`)
  }

  return {
    ...data,
    description: data.description ?? '',
    attachment_url: await resolvePrivateFileUrl(data.attachment_path),
  } as EventItem
}

export async function deleteEvent(eventId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase 未設定')
  const { error } = await supabase.from('events').delete().eq('id', eventId)
  if (error) {
    throw new Error(`刪除失敗：${error.message}`)
  }
}

// =============================================================================
// Submissions (`public.submissions`)
// =============================================================================
export async function fetchSubmissions(): Promise<SubmissionRecord[]> {
  if (!supabase) throw new Error('Supabase 未設定')

  const { data, error } = await supabase
    .from('submissions')
    .select(
      'id, event_id, parent_id, class_id, student_name, parent_note, file_path, file_type, status, submitted_at',
    )
    .order('submitted_at', { ascending: false })

  if (error) {
    throw new Error(`載入上傳紀錄失敗：${error.message}`)
  }

  const rows = (data ?? []) as Array<{
    id: string
    event_id: string
    parent_id: string
    class_id: string | null
    student_name: string
    parent_note: string | null
    file_path: string
    file_type: FileType
    status: 'submitted' | 'verified'
    submitted_at: string
  }>

  return Promise.all(
    rows.map(async (row) => ({
      ...row,
      parent_note: row.parent_note ?? '',
      file_url: (await resolvePrivateFileUrl(row.file_path)) ?? '',
    })),
  )
}

export async function insertSubmission(
  input: CreateSubmissionInput,
): Promise<SubmissionRecord> {
  if (!supabase) throw new Error('Supabase 未設定')

  const { data, error } = await supabase
    .from('submissions')
    .insert({
      event_id: input.event_id,
      parent_id: input.parent_id,
      class_id: input.class_id,
      student_name: input.student_name,
      parent_note: input.parent_note,
      file_path: input.file_path,
      file_type: input.file_type,
      status: 'submitted',
    })
    .select(
      'id, event_id, parent_id, class_id, student_name, parent_note, file_path, file_type, status, submitted_at',
    )
    .single()

  if (error || !data) {
    throw new Error(`儲存提交紀錄失敗：${error?.message ?? '未知錯誤'}`)
  }

  return {
    ...data,
    parent_note: data.parent_note ?? '',
    file_url: (await resolvePrivateFileUrl(data.file_path)) ?? '',
  } as SubmissionRecord
}

export async function verifySubmissionInDb(
  submissionId: string,
): Promise<SubmissionRecord> {
  if (!supabase) throw new Error('Supabase 未設定')

  const { data, error } = await supabase
    .from('submissions')
    .update({ status: 'verified' })
    .eq('id', submissionId)
    .select(
      'id, event_id, parent_id, class_id, student_name, parent_note, file_path, file_type, status, submitted_at',
    )
    .single()

  if (error || !data) {
    throw new Error(`更新確認狀態失敗：${error?.message ?? '未知錯誤'}`)
  }

  return {
    ...data,
    parent_note: data.parent_note ?? '',
    file_url: (await resolvePrivateFileUrl(data.file_path)) ?? '',
  } as SubmissionRecord
}

// =============================================================================
// Push Subscriptions (`public.push_subscriptions`)
// =============================================================================
export async function fetchUserPushSubscription(
  userId: string,
  endpoint?: string,
): Promise<PushSubscriptionRecord | null> {
  if (!supabase) return null

  let query = supabase
    .from('push_subscriptions')
    .select('user_id, endpoint, subscription_json, enabled_0600, enabled_1800')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })
    .limit(1)

  if (endpoint) {
    query = supabase
      .from('push_subscriptions')
      .select('user_id, endpoint, subscription_json, enabled_0600, enabled_1800')
      .eq('user_id', userId)
      .eq('endpoint', endpoint)
      .limit(1)
  }

  const { data, error } = await query
  if (error || !data || data.length === 0) return null

  const row = data[0] as {
    user_id: string
    endpoint: string
    subscription_json: Record<string, unknown>
    enabled_0600: boolean
    enabled_1800: boolean
  }

  return row
}

export async function upsertPushSubscription(
  record: PushSubscriptionRecord,
): Promise<void> {
  if (!supabase) return

  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: record.user_id,
      endpoint: record.endpoint,
      subscription_json: record.subscription_json,
      enabled_0600: record.enabled_0600,
      enabled_1800: record.enabled_1800,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'endpoint' },
  )

  if (error) {
    throw new Error(`儲存推送設定失敗：${error.message}`)
  }
}

export async function deletePushSubscription(
  userId: string,
  endpoint?: string,
): Promise<void> {
  if (!supabase) return

  let query = supabase
    .from('push_subscriptions')
    .delete()
    .eq('user_id', userId)

  if (endpoint) {
    query = query.eq('endpoint', endpoint)
  }

  await query
}
