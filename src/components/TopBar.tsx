import { LogOut, UserRound } from 'lucide-react'
import type { UserRole } from '../types'

interface TopBarProps {
  role: UserRole
  schoolName: string
  schoolSubtitle: string
  activeClassName: string
  userLabel: string
  canSwitchRole: boolean
  onRoleChange: (role: UserRole) => void
  onOpenAuth: () => void
  onSignOut: () => Promise<void>
}

export function TopBar({
  role,
  schoolName,
  schoolSubtitle,
  activeClassName,
  userLabel,
  canSwitchRole,
  onRoleChange,
  onOpenAuth,
  onSignOut,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#F3ECE1] bg-[#FFFDF7]/95 px-4 pt-3 pb-2.5 backdrop-blur-md md:hidden">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-bold text-[#786B5E]">
            {schoolName}
            {activeClassName
              ? ` · ${activeClassName}`
              : schoolSubtitle
                ? ` · ${schoolSubtitle}`
                : ''}
          </p>
          <p className="mt-0.5 truncate text-[17px] font-black text-[#3B3028]">
            {userLabel}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {canSwitchRole && (
            <div
              role="group"
              aria-label="切換角色模式"
              className="flex items-center rounded-full border border-[#F3ECE1] bg-[#FFF3D6] p-0.5"
            >
              <button
                id="switch-parent-mode"
                type="button"
                onClick={() => onRoleChange('parent')}
                className={`rounded-full px-2.5 py-1 text-[12px] font-black whitespace-nowrap transition active:scale-95 ${
                  role === 'parent'
                    ? 'bg-[#FFB830] text-[#3B3028] shadow-xs'
                    : 'text-[#786B5E]'
                }`}
              >
                家長
              </button>
              <button
                id="switch-teacher-mode"
                type="button"
                onClick={() => onRoleChange('teacher')}
                className={`rounded-full px-2.5 py-1 text-[12px] font-black whitespace-nowrap transition active:scale-95 ${
                  role === 'teacher'
                    ? 'bg-[#3B3028] text-white shadow-xs'
                    : 'text-[#786B5E]'
                }`}
              >
                老師
              </button>
            </div>
          )}

          <button
            id="btn-open-auth"
            type="button"
            onClick={onOpenAuth}
            aria-label="個人與小朋友資料"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#F3ECE1] bg-white text-[#786B5E] transition active:scale-95 hover:border-[#FFB830]"
          >
            <UserRound className="h-4 w-4" strokeWidth={2.4} />
          </button>

          <button
            id="btn-topbar-logout"
            type="button"
            onClick={() => void onSignOut()}
            aria-label="登出帳戶"
            className="inline-flex h-9 items-center gap-1 rounded-full bg-[#FFF0F0] px-2.5 text-[12px] font-black text-[#D64545] transition active:scale-95"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={2.5} />
            登出
          </button>
        </div>
      </div>
    </header>
  )
}
