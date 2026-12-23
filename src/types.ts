export type UserRole = 'parent' | 'teacher'

export type ParentTab = 'today' | 'term' | 'admin' | 'uploads'
export type TeacherTab = 'submissions' | 'manage' | 'school'

/** Maps directly to `public.events.category` */
export type EventCategory = 'notice' | 'activity' | 'holiday' | 'admin'

/** Maps directly to `public.submissions.file_type` */
export type FileType = 'image' | 'pdf'

/** Maps directly to `public.submissions.status` */
export type SubmissionStatus = 'submitted' | 'verified'

/** Maps directly to `public.school_settings` */
export interface SchoolSettings {
  id: number
  school_name: string
  school_subtitle: string
  contact_phone: string
  school_address: string
  updated_at?: string
}

/** Maps directly to `public.classes` */
export interface SchoolClass {
  id: string
  name: string
  academic_year: string
  is_active: boolean
  created_at?: string
}

/** Maps directly to `public.teacher_whitelist` */
export interface TeacherWhitelistEntry {
  email: string
  note: string
  created_at?: string
}

/** Maps directly to `public.profiles` */
export interface UserProfile {
  id: string
  email: string
  role: UserRole
  display_name: string
  student_name: string
  class_id: string | null
  created_at?: string
}

/** Maps directly to `public.events` */
export interface EventItem {
  id: string
  class_id: string | null
  title: string
  description: string
  category: EventCategory
  /** 活動／假期日期 (YYYY-MM-DD) */
  event_date: string | null
  /** 通告截止日期 (YYYY-MM-DD) */
  due_date: string | null
  requires_upload: boolean
  /** Private Storage 路徑 */
  attachment_path: string | null
  /** Resolved Signed URL for viewing attachment */
  attachment_url?: string | null
  /** 行政資訊置頂用 */
  is_pinned: boolean
  created_by: string | null
  created_at: string
  /** Client-side read flag (stored in localStorage) */
  isReadByCurrentParent?: boolean
}

/** Maps directly to `public.submissions` */
export interface SubmissionRecord {
  id: string
  event_id: string
  parent_id: string
  class_id: string | null
  student_name: string
  parent_note: string
  /** Private Storage object path */
  file_path: string
  /** Resolved Signed URL / ObjectURL for browser display */
  file_url: string
  file_type: FileType
  status: SubmissionStatus
  submitted_at: string
  file_name?: string
  file_size_label?: string
}

/** Maps directly to `public.push_subscriptions` */
export interface PushSubscriptionRecord {
  user_id: string
  endpoint: string
  subscription_json: Record<string, unknown>
  enabled_0600: boolean
  enabled_1800: boolean
}

export interface WeatherAlertBanner {
  severity: 'red' | 'orange'
  signalName: string
  edbReminder: string
}

export interface ParentWeatherTip {
  id: string
  kind: 'rain' | 'cold' | 'hot' | 'mild'
  text: string
}

export interface LiveWeatherData {
  currentTempC: number | null
  highTempC: number | null
  lowTempC: number | null
  shortDesc: string
  stationName: string
  maxRainfallMm: number
  iconCode: number | null
  updatedAtLabel: string | null
  severeAlert: WeatherAlertBanner | null
  tips: ParentWeatherTip[]
  isFallback: boolean
  fallbackReason?: string
}

/** Helper to get the effective display date (YYYY-MM-DD) of any event */
export function getEventPrimaryDate(evt: EventItem): string {
  return evt.due_date ?? evt.event_date ?? evt.created_at.slice(0, 10)
}
