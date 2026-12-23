import { KeyRound } from 'lucide-react'
import type { UserRole } from '../types'

interface TopBarProps {
  role: UserRole
  schoolName: string
  schoolSubtitle: string
  activeClassName: string
  userLabel: string
  isAuthenticated: boolean
  canSwitchRole: boolean
  onRoleChange: (role: UserRole) => void
  onOpenAuth: () => void
}

export function TopBar({
  role,
  schoolName,
  schoolSubtitle,
  activeClassName,
  userLabel,
  isAuthenticated,
  canSwitchRole,
  onRoleChange,
  onOpenAuth,
}: TopBarProps) {
  return (
    <header className="border-b border-[#F3ECE1]/80 bg-[#FFFDF7]/95 px-4 pt-3 pb-2.5 backdrop-blur-md">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <span className="truncate text-[13px] font-bold text-[#786B5E]">
              {schoolName}
              {activeClassName ? ` · ${activeClassName}` : schoolSubtitle ? ` · ${schoolSubtitle}` : ''}
            </span>
          </div>
          <p className="mt-0.5 truncate text-[17px] font-black text-[#3B3028]">
            {userLabel}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            id="btn-open-auth"
            type="button"
            onClick={onOpenAuth}
            aria-label={isAuthenticated ? '檢視或編輯個人檔案' : '電郵驗證碼登入'}
            className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition active:scale-95 ${
              isAuthenticated
                ? 'border-[#BFEBD7] bg-[#EFFBF5] text-[#2D7A5B]'
                : 'border-[#F3ECE1] bg-white text-[#786B5E] hover:border-[#FFB830]'
            }`}
          >
            <KeyRound className="h-4 w-4" strokeWidth={2.4} />
            {isAuthenticated && (
              <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#52C498] ring-2 ring-white" />
            )}
          </button>

          {canSwitchRole && (
            <div
              role="group"
              aria-label="切換角色模式"
              className="flex items-center rounded-full border border-[#F3ECE1] bg-[#FFF3D6] p-1"
            >
              <button
                id="switch-parent-mode"
                type="button"
                onClick={() => onRoleChange('parent')}
                className={`rounded-full px-2.5 py-1.5 text-[13px] font-black whitespace-nowrap transition active:scale-95 ${
                  role === 'parent'
                    ? 'bg-[#FFB830] text-[#3B3028] shadow-xs'
                    : 'text-[#786B5E] hover:text-[#3B3028]'
                }`}
              >
                家長模式
              </button>
              <button
                id="switch-teacher-mode"
                type="button"
                onClick={() => onRoleChange('teacher')}
                className={`rounded-full px-2.5 py-1.5 text-[13px] font-black whitespace-nowrap transition active:scale-95 ${
                  role === 'teacher'
                    ? 'bg-[#3B3028] text-white shadow-xs'
                    : 'text-[#786B5E] hover:text-[#3B3028]'
                }`}
              >
                老師模式
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
