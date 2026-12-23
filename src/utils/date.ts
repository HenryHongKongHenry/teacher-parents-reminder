const WEEKDAYS_ZH = ['日', '一', '二', '三', '四', '五', '六']

export function formatISODate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getTodayISO(): string {
  return formatISODate(new Date())
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

export function addDaysISO(baseISO: string, deltaDays: number): string {
  const d = parseISODate(baseISO)
  d.setDate(d.getDate() + deltaDays)
  return formatISODate(d)
}

export function diffDaysFromToday(targetISO: string, todayISO = getTodayISO()): number {
  const target = parseISODate(targetISO)
  const today = parseISODate(todayISO)
  const msPerDay = 24 * 60 * 60 * 1000
  return Math.round((target.getTime() - today.getTime()) / msPerDay)
}

export function formatShortHKDate(iso: string): string {
  const d = parseISODate(iso)
  const month = d.getMonth() + 1
  const day = d.getDate()
  const weekday = WEEKDAYS_ZH[d.getDay()]
  return `${month}月${day}日（${weekday}）`
}

export function formatMonthHeading(year: number, monthIndex0: number): string {
  return `${year}年${monthIndex0 + 1}月`
}

export function formatRelativeDeadline(iso: string, todayISO = getTodayISO()): {
  label: string
  isOverdue: boolean
  isUrgent: boolean
} {
  const diff = diffDaysFromToday(iso, todayISO)
  if (diff < 0) {
    return { label: `已過期 ${Math.abs(diff)} 日`, isOverdue: true, isUrgent: true }
  }
  if (diff === 0) {
    return { label: '今日截止', isOverdue: false, isUrgent: true }
  }
  if (diff === 1) {
    return { label: '明日截止', isOverdue: false, isUrgent: true }
  }
  if (diff <= 3) {
    return { label: `仲有 ${diff} 日`, isOverdue: false, isUrgent: true }
  }
  return { label: `${diff} 日後截止`, isOverdue: false, isUrgent: false }
}

export function formatNowTimestamp(): string {
  const now = new Date()
  const month = now.getMonth() + 1
  const day = now.getDate()
  const hh = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  return `${month}月${day}日 ${hh}:${mm}`
}

export function getMonthKey(iso: string): string {
  return iso.slice(0, 7) // YYYY-MM
}

export function formatSubmittedAt(timestamp: string): string {
  if (!timestamp) return ''
  const parsed = new Date(timestamp)
  if (Number.isNaN(parsed.getTime())) {
    return timestamp
  }
  const month = parsed.getMonth() + 1
  const day = parsed.getDate()
  const hh = String(parsed.getHours()).padStart(2, '0')
  const mm = String(parsed.getMinutes()).padStart(2, '0')
  return `${month}月${day}日 ${hh}:${mm}`
}

