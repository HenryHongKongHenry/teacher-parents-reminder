import { CheckCircle2, KeyRound, Loader2, LogOut, Mail, UserRound, X } from 'lucide-react'
import { useState } from 'react'
import { isSupabaseConfigured } from '../lib/supabase'
import {
  sendEmailOtp,
  signOutAuth,
  updateMyProfile,
  verifyEmailOtp,
} from '../services/supabaseData'
import type { SchoolClass, UserProfile } from '../types'

interface AuthOtpModalProps {
  isOpen: boolean
  profile: UserProfile | null
  classes: SchoolClass[]
  onAuthenticated: (userId: string, email: string) => Promise<void>
  onProfileUpdated: (profile: UserProfile) => void
  onSignedOut: () => void
  onClose: () => void
}

export function AuthOtpModal({
  isOpen,
  profile,
  classes,
  onAuthenticated,
  onProfileUpdated,
  onSignedOut,
  onClose,
}: AuthOtpModalProps) {
  const [email, setEmail] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [step, setStep] = useState<'email' | 'verify'>('email')
  const [displayName, setDisplayName] = useState(profile?.display_name ?? '')
  const [studentName, setStudentName] = useState(profile?.student_name ?? '')
  const [classId, setClassId] = useState<string>(
    profile?.class_id ?? classes.find((c) => c.is_active)?.id ?? '',
  )
  const [isBusy, setIsBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  if (!isOpen) return null

  const activeClasses = classes.filter((c) => c.is_active)

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = email.trim()
    if (!trimmed || !trimmed.includes('@')) {
      setErrorMsg('請輸入有效嘅電郵地址呀 ✉️')
      return
    }
    setErrorMsg('')
    setIsBusy(true)
    try {
      if (isSupabaseConfigured) {
        await sendEmailOtp(trimmed)
      }
      setStep('verify')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '發送驗證碼失敗')
    } finally {
      setIsBusy(false)
    }
  }

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    const code = otpCode.trim()
    if (code.length < 6) {
      setErrorMsg('請輸入 6 位數字驗證碼')
      return
    }
    setErrorMsg('')
    setIsBusy(true)
    try {
      const userId = isSupabaseConfigured
        ? await verifyEmailOtp(email.trim(), code)
        : `demo-user-${Date.now()}`
      await onAuthenticated(userId, email.trim())
      setStep('email')
      setOtpCode('')
      onClose()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '驗證失敗，請再試一次')
    } finally {
      setIsBusy(false)
    }
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile) return
    setErrorMsg('')
    setIsBusy(true)
    try {
      const updated: UserProfile = isSupabaseConfigured
        ? await updateMyProfile(profile.id, {
            display_name: displayName.trim(),
            student_name: studentName.trim(),
            class_id: classId || null,
          })
        : {
            ...profile,
            display_name: displayName.trim(),
            student_name: studentName.trim(),
            class_id: classId || null,
          }
      onProfileUpdated(updated)
      onClose()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '儲存個人資料失敗')
    } finally {
      setIsBusy(false)
    }
  }

  const handleSignOut = async () => {
    setIsBusy(true)
    try {
      await signOutAuth()
      onSignedOut()
      onClose()
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <div
      id="auth-otp-modal"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#3B3028]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-otp-title"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up max-h-[92dvh] w-full max-w-[440px] overflow-y-auto rounded-t-3xl border border-[#F3ECE1] bg-[#FFFDF7] p-5 pb-7 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF3D6] px-3 py-1 text-[13px] font-bold text-[#9C6500]">
              {profile ? '👤 我的家校檔案' : '🔐 Magic Link / OTP 免密碼登入'}
            </span>
            <h2
              id="auth-otp-title"
              className="mt-2 text-[20px] font-black text-[#3B3028]"
            >
              {profile ? '個人與小朋友資料' : '輸入電郵收登入連結或驗證碼'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F6F0E4] text-[#3B3028] transition active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {profile ? (
          <form onSubmit={(e) => void handleSaveProfile(e)} className="mt-4 space-y-4">
            <div className="flex items-center gap-3 rounded-3xl border border-[#BFEBD7] bg-[#EFFBF5] p-3.5">
              <CheckCircle2 className="h-6 w-6 shrink-0 text-[#52C498]" />
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-[#2D7A5B]">
                  身分：{profile.role === 'teacher' ? '👩‍🏫 老師（白名單自動認證）' : '👨‍👩‍👧 家長'}
                </p>
                <p className="truncate text-[15px] font-black text-[#3B3028]">
                  {profile.email}
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-display-name"
                className="mb-1 block text-[14px] font-black text-[#3B3028]"
              >
                稱呼（例：陳爸爸／林老師）
              </label>
              <div className="relative">
                <UserRound className="pointer-events-none absolute top-1/2 left-3.5 h-4.5 w-4.5 -translate-y-1/2 text-[#9C8F82]" />
                <input
                  id="profile-display-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-2xl border-2 border-[#F3ECE1] bg-white py-3 pr-4 pl-10 text-[16px] font-bold text-[#3B3028] focus:border-[#FFB830] focus:outline-none"
                />
              </div>
            </div>

            {profile.role === 'parent' && (
              <>
                <div>
                  <label
                    htmlFor="profile-student-name"
                    className="mb-1 block text-[14px] font-black text-[#3B3028]"
                  >
                    小朋友姓名
                  </label>
                  <input
                    id="profile-student-name"
                    type="text"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="例：陳樂天"
                    className="w-full rounded-2xl border-2 border-[#F3ECE1] bg-white px-4 py-3 text-[16px] font-bold text-[#3B3028] focus:border-[#FFB830] focus:outline-none"
                  />
                </div>

                <div>
                  <span className="mb-1.5 block text-[14px] font-black text-[#3B3028]">
                    就讀班級
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {activeClasses.map((cls) => (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => setClassId(cls.id)}
                        className={`rounded-full px-3.5 py-2 text-[14px] font-black transition active:scale-95 ${
                          classId === cls.id
                            ? 'bg-[#FFB830] text-[#3B3028]'
                            : 'border border-[#F3ECE1] bg-white text-[#3B3028]'
                        }`}
                      >
                        {cls.name}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {errorMsg && (
              <p className="rounded-2xl bg-[#FFF0F0] px-3.5 py-2.5 text-[14px] font-bold text-[#D64545]">
                {errorMsg}
              </p>
            )}

            <button
              id="btn-save-profile"
              type="submit"
              disabled={isBusy}
              className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-[#FFB830] px-5 py-3 text-[16px] font-black text-[#3B3028] shadow-xs transition active:scale-95 disabled:opacity-60"
            >
              {isBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : '儲存檔案資料'}
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleSignOut()}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#FFF0F0] px-5 py-2.5 text-[15px] font-black text-[#D64545] transition active:scale-95"
            >
              <LogOut className="h-4.5 w-4.5" />
              登出帳戶
            </button>
          </form>
        ) : step === 'email' ? (
          <form onSubmit={(e) => void handleSendOtp(e)} className="mt-4 space-y-4">
            <p className="text-[15px] leading-relaxed text-[#786B5E]">
              輸入電郵後，系統會寄出 6 位驗證碼；若電郵已列入老師白名單，登入即自動成為老師！
            </p>
            <div>
              <label
                htmlFor="otp-email-input"
                className="mb-1.5 block text-[15px] font-bold text-[#3B3028]"
              >
                電郵地址
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-[#9C8F82]" />
                <input
                  id="otp-email-input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="parent@example.com"
                  className="w-full rounded-2xl border-2 border-[#F3ECE1] bg-white py-3.5 pr-4 pl-11 text-[16px] font-bold text-[#3B3028] focus:border-[#FFB830] focus:outline-none"
                />
              </div>
            </div>

            {errorMsg && (
              <p className="rounded-2xl bg-[#FFF0F0] px-3.5 py-2.5 text-[14px] font-bold text-[#D64545]">
                {errorMsg}
              </p>
            )}

            <button
              id="btn-send-otp"
              type="submit"
              disabled={isBusy}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#FFB830] px-5 py-3 text-[17px] font-black text-[#3B3028] shadow-sm transition active:scale-95 hover:bg-[#F5A815] disabled:opacity-60"
            >
              {isBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : '✉️ 寄出 6 位驗證碼'}
            </button>
          </form>
        ) : (
          <form onSubmit={(e) => void handleVerifyOtp(e)} className="mt-4 space-y-4">
            <p className="text-[15px] leading-relaxed text-[#786B5E]">
              驗證碼已寄至 <strong className="text-[#3B3028]">{email}</strong>
              {!isSupabaseConfigured && '（示範模式：輸入任意 6 位數即可）'}
            </p>
            <div>
              <label
                htmlFor="otp-code-input"
                className="mb-1.5 block text-[15px] font-bold text-[#3B3028]"
              >
                6 位數字驗證碼
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-[#9C8F82]" />
                <input
                  id="otp-code-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="123456"
                  className="w-full rounded-2xl border-2 border-[#F3ECE1] bg-white py-3.5 pr-4 pl-11 text-[20px] font-black tracking-[0.35em] text-[#3B3028] focus:border-[#FFB830] focus:outline-none"
                />
              </div>
            </div>

            {errorMsg && (
              <p className="rounded-2xl bg-[#FFF0F0] px-3.5 py-2.5 text-[14px] font-bold text-[#D64545]">
                {errorMsg}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep('email')}
                className="min-h-[50px] rounded-full border-2 border-[#F3ECE1] bg-white px-4 text-[15px] font-bold text-[#786B5E] transition active:scale-95"
              >
                改電郵
              </button>
              <button
                id="btn-verify-otp"
                type="submit"
                disabled={isBusy}
                className="flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-full bg-[#52C498] px-5 py-3 text-[17px] font-black text-white shadow-sm transition active:scale-95 disabled:opacity-60"
              >
                {isBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : '確認登入'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
