import {
  CalendarDays,
  ClipboardCheck,
  FileCheck2,
  LogOut,
  Megaphone,
  PenSquare,
  School,
  Sun,
  UserCog,
} from 'lucide-react'
import type { ParentTab, TeacherTab, UserRole } from '../types'

interface DesktopSidebarProps {
  role: UserRole
  parentTab: ParentTab
  teacherTab: TeacherTab
  schoolName: string
  schoolSubtitle: string
  activeClassName: string
  userLabel: string
  userEmail: string
  canSwitchRole: boolean
  urgentCount: number
  unreadAdminCount: number
  pendingReviewCount: number
  onRoleChange: (role: UserRole) => void
  onParentTabChange: (tab: ParentTab) => void
  onTeacherTabChange: (tab: TeacherTab) => void
  onOpenProfile: () => void
  onSignOut: () => Promise<void>
}

export function DesktopSidebar({
  role,
  parentTab,
  teacherTab,
  schoolName,
  schoolSubtitle,
  activeClassName,
  userLabel,
  userEmail,
  canSwitchRole,
  urgentCount,
  unreadAdminCount,
  pendingReviewCount,
  onRoleChange,
  onParentTabChange,
  onTeacherTabChange,
  onOpenProfile,
  onSignOut,
}: DesktopSidebarProps) {
  const parentTabs: Array<{
    id: ParentTab
    label: string
    icon: typeof Sun
    badge?: number
    badgeColor?: string
  }> = [
    { id: 'today', label: '今日焦點', icon: Sun, badge: urgentCount, badgeColor: 'bg-[#FF7A7A]' },
    { id: 'term', label: '學期日程', icon: CalendarDays },
    {
      id: 'admin',
      label: '學校行政',
      icon: Megaphone,
      badge: unreadAdminCount,
      badgeColor: 'bg-[#A78BFA]',
    },
    { id: 'uploads', label: '我的上傳', icon: FileCheck2 },
  ]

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
    { id: 'school', label: '學校與班級', icon: School },
  ]

  return (
    <aside
      aria-label="電腦版主導覽欄"
      className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-[#F3ECE1] bg-white px-4 py-5 md:flex lg:w-72"
    >
      {/* 校名與可愛標誌 */}
      <div className="rounded-3xl border border-[#F3ECE1] bg-gradient-to-br from-[#FFF3D6] to-[#FFFDF7] p-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-[24px] shadow-2xs">
            🌻
          </span>
          <div className="min-w-0">
            <p className="truncate text-[16px] leading-snug font-black text-[#3B3028]">
              {schoolName}
            </p>
            {schoolSubtitle && (
              <p className="truncate text-[12px] font-bold text-[#9C6500]">
                {schoolSubtitle}
              </p>
            )}
          </div>
        </div>

        {/* 用戶身分／學生與班級標籤 */}
        <button
          id="sidebar-open-profile"
          type="button"
          onClick={onOpenProfile}
          className="mt-3 flex w-full items-center justify-between gap-2 rounded-2xl border border-[#F3ECE1] bg-white px-3 py-2 text-left transition active:scale-95 hover:border-[#FFB830]"
        >
          <div className="min-w-0">
            <p className="truncate text-[14px] font-black text-[#3B3028]">
              {userLabel}
            </p>
            <div className="mt-0.5 flex flex-wrap items-center gap-1">
              {role === 'parent' && activeClassName && (
                <span className="rounded-full bg-[#FFF3D6] px-2 py-0.5 text-[11px] font-black text-[#9C6500]">
                  {activeClassName}
                </span>
              )}
              <span className="truncate text-[11px] font-medium text-[#786B5E]">
                {userEmail}
              </span>
            </div>
          </div>
          <UserCog className="h-4 w-4 shrink-0 text-[#9C8F82]" />
        </button>

        {/* 老師帳號專用視角切換 */}
        {canSwitchRole && (
          <div
            role="group"
            aria-label="切換角色視角"
            className="mt-3 grid grid-cols-2 gap-1 rounded-full border border-[#F3ECE1] bg-white p-1"
          >
            <button
              type="button"
              onClick={() => onRoleChange('parent')}
              className={`rounded-full py-1.5 text-[12px] font-black transition active:scale-95 ${
                role === 'parent'
                  ? 'bg-[#FFB830] text-[#3B3028]'
                  : 'text-[#786B5E] hover:text-[#3B3028]'
              }`}
            >
              家長視角
            </button>
            <button
              type="button"
              onClick={() => onRoleChange('teacher')}
              className={`rounded-full py-1.5 text-[12px] font-black transition active:scale-95 ${
                role === 'teacher'
                  ? 'bg-[#3B3028] text-white'
                  : 'text-[#786B5E] hover:text-[#3B3028]'
              }`}
            >
              老師後台
            </button>
          </div>
        )}
      </div>

      {/* 主選單 */}
      <nav className="mt-5 flex-1 space-y-1.5 overflow-y-auto">
        <p className="px-3 pb-1 text-[11px] font-black tracking-wider text-[#9C8F82]">
          {role === 'parent' ? '家長專區' : '老師管理後台'}
        </p>

        {role === 'parent'
          ? parentTabs.map((tab) => {
              const Icon = tab.icon
              const active = parentTab === tab.id
              return (
                <button
                  key={tab.id}
                  id={`sidebar-parent-${tab.id}`}
                  type="button"
                  onClick={() => onParentTabChange(tab.id)}
                  className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-3 text-[15px] font-black transition active:scale-95 ${
                    active
                      ? 'bg-[#FFF3D6] text-[#9C6500] shadow-2xs'
                      : 'text-[#5E5246] hover:bg-[#FFFDF7]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon
                      className={`h-5 w-5 ${active ? 'text-[#E59800]' : 'text-[#9C8F82]'}`}
                      strokeWidth={active ? 2.5 : 2.1}
                    />
                    {tab.label}
                  </span>
                  {tab.badge !== undefined && tab.badge > 0 && (
                    <span
                      className={`flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-black text-white ${
                        tab.badgeColor ?? 'bg-[#FF7A7A]'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              )
            })
          : teacherTabs.map((tab) => {
              const Icon = tab.icon
              const active = teacherTab === tab.id
              return (
                <button
                  key={tab.id}
                  id={`sidebar-teacher-${tab.id}`}
                  type="button"
                  onClick={() => onTeacherTabChange(tab.id)}
                  className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-3 text-[15px] font-black transition active:scale-95 ${
                    active
                      ? 'bg-[#FFF3D6] text-[#9C6500] shadow-2xs'
                      : 'text-[#5E5246] hover:bg-[#FFFDF7]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon
                      className={`h-5 w-5 ${active ? 'text-[#E59800]' : 'text-[#9C8F82]'}`}
                      strokeWidth={active ? 2.5 : 2.1}
                    />
                    {tab.label}
                  </span>
                  {tab.badge !== undefined && tab.badge > 0 && (
                    <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#FF7A7A] px-1.5 text-[11px] font-black text-white">
                      {tab.badge}
                    </span>
                  )}
                </button>
              )
            })}
      </nav>

      {/* 底部登出按鈕 */}
      <div className="mt-4 border-t border-[#F3ECE1] pt-4">
        <button
          id="sidebar-btn-logout"
          type="button"
          onClick={() => void onSignOut()}
          className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#FFF0F0] px-4 py-2.5 text-[14px] font-black text-[#D64545] transition active:scale-95 hover:bg-[#FFE0E0]"
        >
          <LogOut className="h-4.5 w-4.5" strokeWidth={2.4} />
          登出帳戶
        </button>
      </div>
    </aside>
  )
}
