import { AlertCircle, CheckCircle2, KeyRound, Loader2, Mail, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { isSupabaseConfigured } from '../lib/supabase'
import { sendEmailOtp, verifyEmailOtp } from '../services/supabaseData'

interface LoginViewProps {
  onAuthenticated: (userId: string) => Promise<void>
}

export function LoginView({ onAuthenticated }: LoginViewProps) {
  const [email, setEmail] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [sentEmail, setSentEmail] = useState<string | null>(null)
  const [isSending, setIsSending] = useState(false)
  const [isVerifying, setIsVerifying] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleSendLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isSupabaseConfigured) return
    const trimmed = email.trim()
    if (!trimmed || !trimmed.includes('@')) {
      setErrorMsg('請輸入有效嘅電郵地址呀 ✉️')
      return
    }
    setErrorMsg(null)
    setIsSending(true)
    try {
      await sendEmailOtp(trimmed)
      setSentEmail(trimmed)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '寄送登入電郵失敗，請稍後再試')
    } finally {
      setIsSending(false)
    }
  }

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isSupabaseConfigured || !sentEmail) return
    const code = otpCode.trim()
    if (code.length < 6) {
      setErrorMsg('請輸入電郵內嘅 6 位數字驗證碼')
      return
    }
    setErrorMsg(null)
    setIsVerifying(true)
    try {
      const userId = await verifyEmailOtp(sentEmail, code)
      await onAuthenticated(userId)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '驗證碼不正確或已過期，請再試一次')
    } finally {
      setIsVerifying(false)
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#F6F0E4] px-4 py-8 md:px-8">
      {/* 手機版：置中單卡；電腦版 (md/lg+)：左右分欄可愛大卡片 */}
      <div className="w-full max-w-[440px] overflow-hidden rounded-3xl border-[1.5px] border-[#F3ECE1] bg-white shadow-[0_18px_48px_-16px_rgba(120,95,65,0.22)] md:grid md:max-w-4xl md:grid-cols-2">
        {/* 左側歡迎視覺區（電腦版展示完整插畫風區塊；手機版精簡為頂部暖黃標題區） */}
        <section className="flex flex-col justify-between bg-gradient-to-br from-[#FFF3D6] via-[#FFF9EA] to-[#FFFDF7] p-6 text-center md:p-10 md:text-left">
          <div>
            <div className="mx-auto inline-flex h-16 w-16 items-center justify-center rounded-3xl bg-white text-[36px] shadow-sm ring-1 ring-[#F3ECE1] md:mx-0 md:h-20 md:w-20 md:text-[44px]">
              <span aria-hidden="true">🌻</span>
            </div>

            <h1 className="mt-4 text-[26px] leading-tight font-black text-[#3B3028] md:text-[32px]">
              家校小助手 🌻
            </h1>
            <p className="mt-2 text-[15px] leading-relaxed font-bold text-[#786B5E] md:text-[16px]">
              請先登入查看專屬班級與學期資訊
            </p>
          </div>

          {/* 電腦版專屬溫暖可愛特色視覺卡片（不含任何學校／班級／學生私隱資料） */}
          <div className="mt-8 hidden space-y-3 md:block">
            <div className="flex items-center gap-3 rounded-2xl border border-[#F3ECE1] bg-white/90 px-4 py-3 shadow-2xs">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EBF6FF] text-[20px]">
                🌤️
              </span>
              <div>
                <p className="text-[14px] font-black text-[#3B3028]">香港天文台返學提示</p>
                <p className="text-[12px] font-medium text-[#786B5E]">
                  即時氣溫、落雨帶遮與暴雨停課提醒
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-[#F3ECE1] bg-white/90 px-4 py-3 shadow-2xs">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FFF0F0] text-[20px]">
                📮
              </span>
              <div>
                <p className="text-[14px] font-black text-[#3B3028]">一拍即交通告回條</p>
                <p className="text-[12px] font-medium text-[#786B5E]">
                  影相自動壓縮加密上傳，老師收妥一目了然
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-[#F3ECE1] bg-white/90 px-4 py-3 shadow-2xs">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EFFBF5] text-[20px]">
                🗓️
              </span>
              <div>
                <p className="text-[14px] font-black text-[#3B3028]">專屬班級學期日程</p>
                <p className="text-[12px] font-medium text-[#786B5E]">
                  月曆清晰標示活動、假期與截止日期
                </p>
              </div>
            </div>
          </div>

          <p className="mt-6 hidden items-center gap-1.5 text-[12px] font-bold text-[#9C6500] md:inline-flex">
            <ShieldCheck className="h-4 w-4 text-[#52C498]" />
            所有通告與學生資料均受登入權限保護
          </p>
        </section>

        {/* 右側免密碼 Email 登入表單 */}
        <section className="flex flex-col justify-center bg-white p-6 md:p-10">
          <div className="mb-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF3D6] px-3 py-1 text-[12px] font-black text-[#9C6500]">
              <KeyRound className="h-3.5 w-3.5" />
              免密碼安全登入
            </span>
            <h2 className="mt-2.5 text-[21px] font-black text-[#3B3028]">
              {sentEmail ? '已寄出登入電郵 ✉️' : '輸入電郵登入帳戶'}
            </h2>
            <p className="mt-1 text-[14px] leading-relaxed font-medium text-[#786B5E]">
              {sentEmail
                ? '請打開收件箱直接點擊登入連結，或輸入電郵內嘅 6 位驗證碼。'
                : '家長及老師同樣只需輸入電郵，即可收取免密碼登入連結（Magic Link）。'}
            </p>
          </div>

          {!sentEmail ? (
            <form onSubmit={(e) => void handleSendLogin(e)} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email-input"
                  className="mb-1.5 block text-[14px] font-black text-[#3B3028]"
                >
                  電郵地址
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-[#9C8F82]" />
                  <input
                    id="login-email-input"
                    type="email"
                    required
                    disabled={!isSupabaseConfigured || isSending}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    autoComplete="email"
                    className="w-full rounded-2xl border-2 border-[#F3ECE1] bg-[#FFFDF7] py-3.5 pr-4 pl-11 text-[16px] font-bold text-[#3B3028] transition focus:border-[#FFB830] focus:bg-white focus:outline-none disabled:opacity-60"
                  />
                </div>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-2xl border border-[#FFD4D4] bg-[#FFF0F0] px-3.5 py-2.5 text-[14px] font-bold text-[#D64545]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                id="btn-send-login-otp"
                type="submit"
                disabled={!isSupabaseConfigured || isSending}
                className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full bg-[#FFB830] px-5 py-3 text-[17px] font-black text-[#3B3028] shadow-sm transition active:scale-95 hover:bg-[#F5A815] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSending ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Mail className="h-5 w-5" />
                )}
                寄送免密碼登入連結
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 rounded-2xl border border-[#BFEBD7] bg-[#EFFBF5] p-3.5 text-[14px] font-bold text-[#2D7A5B]">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#52C498]" />
                <span>
                  登入連結已寄往 <strong className="underline">{sentEmail}</strong>，按電郵內連結會自動登入！
                </span>
              </div>

              <form onSubmit={(e) => void handleVerifyCode(e)} className="space-y-3">
                <label
                  htmlFor="login-otp-input"
                  className="block text-[14px] font-black text-[#3B3028]"
                >
                  或直接輸入 6 位數字驗證碼
                </label>
                <input
                  id="login-otp-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={8}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="例如：123456"
                  className="w-full rounded-2xl border-2 border-[#F3ECE1] bg-[#FFFDF7] px-4 py-3 text-center text-[22px] font-black tracking-[0.35em] text-[#3B3028] focus:border-[#FFB830] focus:bg-white focus:outline-none"
                />

                {errorMsg && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-2xl border border-[#FFD4D4] bg-[#FFF0F0] px-3.5 py-2.5 text-[14px] font-bold text-[#D64545]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  id="btn-verify-login-otp"
                  type="submit"
                  disabled={isVerifying}
                  className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#52C498] px-5 py-3 text-[16px] font-black text-white shadow-sm transition active:scale-95 hover:bg-[#43B287] disabled:opacity-60"
                >
                  {isVerifying ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    '驗證並登入'
                  )}
                </button>
              </form>

              <button
                type="button"
                onClick={() => {
                  setSentEmail(null)
                  setOtpCode('')
                  setErrorMsg(null)
                }}
                className="w-full rounded-full py-2 text-[14px] font-bold text-[#786B5E] transition hover:text-[#3B3028]"
              >
                ← 重新輸入其他電郵
              </button>
            </div>
          )}

          {!isSupabaseConfigured && (
            <div
              role="note"
              className="mt-5 rounded-2xl border border-[#FFE3A3] bg-[#FFF9EA] px-4 py-3 text-[13px] leading-relaxed font-bold text-[#9C6500]"
            >
              ⚙️ 尚未設定 Supabase 環境變數（<code>VITE_SUPABASE_URL</code> 及{' '}
              <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>），請於本機 <code>.env</code> 或部署平台設定後即可登入使用。
            </div>
          )}

          <p className="mt-5 text-center text-[12px] font-medium text-[#9C8F82] md:text-left">
            未登入前不會讀取任何學校、班級或學生資料。
          </p>
        </section>
      </div>
    </div>
  )
}
