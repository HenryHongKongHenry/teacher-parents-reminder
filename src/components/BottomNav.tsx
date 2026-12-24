import {
  CalendarDays,
  ClipboardCheck,
  FileCheck2,
  Megaphone,
  PenSquare,
  School,
  Sun,
} from 'lucide-react'
import type { ParentTab, TeacherTab, UserRole } from '../types'

interface BottomNavProps {
  role: UserRole
  parentTab: ParentTab
  teacherTab: TeacherTab
  urgentCount: number
  unreadAdminCount: number
  pendingReviewCount: number
  onParentTabChange: (tab: ParentTab) => void
  onTeacherTabChange: (tab: TeacherTab) => void
}

export function BottomNav({
  role,
  parentTab,
  teacherTab,
  urgentCount,
  unreadAdminCount,
  pendingReviewCount,
  onParentTabChange,
  onTeacherTabChange,
}: BottomNavProps) {
  if (role === 'parent') {
    const parentTabs: Array<{
      id: ParentTab
      label: string
      icon: typeof Sun
      badge?: number
      badgeColor?: string
    }> = [
      { id: 'today', label: '今日', icon: Sun, badge: urgentCount, badgeColor: 'bg-[#FF7A7A]' },
      { id: 'term', label: '學期', icon: CalendarDays },
      {
        id: 'admin',
        label: '行政',
        icon: Megaphone,
        badge: unreadAdminCount,
        badgeColor: 'bg-[#A78BFA]',
      },
      { id: 'uploads', label: '我的上傳', icon: FileCheck2 },
    ]

    return (
      <nav
        aria-label="家長模式底部導覽列"
        className="fixed right-0 bottom-0 left-0 z-30 border-t border-[#F3ECE1] bg-white/95 px-2 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid max-w-[520px] grid-cols-4 gap-1">
          {parentTabs.map((tab) => {
            const Icon = tab.icon
            const active = parentTab === tab.id
            return (
              <button
                key={tab.id}
                id={`nav-parent-${tab.id}`}
                type="button"
                onClick={() => onParentTabChange(tab.id)}
                className={`relative flex flex-col items-center justify-center rounded-3xl py-2 transition active:scale-95 ${
                  active
                    ? 'bg-[#FFF3D6] text-[#9C6500]'
                    : 'text-[#786B5E] hover:bg-[#FFFDF7]'
                }`}
              >
                <div className="relative">
                  <Icon
                    className={`h-6 w-6 ${active ? 'text-[#E59800]' : ''}`}
                    strokeWidth={active ? 2.5 : 2}
                  />
                  {tab.badge !== undefined && tab.badge > 0 && (
                    <span
                      className={`absolute -top-1.5 -right-2.5 flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-[11px] font-black text-white shadow-xs ${
                        tab.badgeColor ?? 'bg-[#FF7A7A]'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span className="mt-1 text-[12px] font-black whitespace-nowrap">
                  {tab.label}
                </span>
              </button>
            )
          })}
        </div>
      </nav>
    )
  }

  const teacherTabs: Array<{
    id: TeacherTab
    label: string
    icon: typeof ClipboardCheck
    badge?: number
  }> = [
    {
      id: 'submissions',
      label: '收件進度',
      icon: ClipboardCheck,
      badge: pendingReviewCount,
    },
    { id: 'manage', label: '發布／管理', icon: PenSquare },
    { id: 'school', label: '學校班級', icon: School },
  ]

  return (
    <nav
      aria-label="老師模式底部導覽列"
      className="fixed right-0 bottom-0 left-0 z-30 border-t border-[#F3ECE1] bg-white/95 px-2.5 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
    >
      <div className="mx-auto grid max-w-[520px] grid-cols-3 gap-1.5">
        {teacherTabs.map((tab) => {
          const Icon = tab.icon
          const active = teacherTab === tab.id
          return (
            <button
              key={tab.id}
              id={`nav-teacher-${tab.id}`}
              type="button"
              onClick={() => onTeacherTabChange(tab.id)}
              className={`relative flex flex-col items-center justify-center rounded-3xl py-2 transition active:scale-95 ${
                active
                  ? 'bg-[#FFF3D6] text-[#9C6500]'
                  : 'text-[#786B5E] hover:bg-[#FFFDF7]'
              }`}
            >
              <div className="relative">
                <Icon
                  className={`h-6 w-6 ${active ? 'text-[#E59800]' : ''}`}
                  strokeWidth={active ? 2.5 : 2}
                />
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#FF7A7A] px-1 text-[11px] font-black text-white shadow-xs">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span className="mt-1 text-[13px] font-black">{tab.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
