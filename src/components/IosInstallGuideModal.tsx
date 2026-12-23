import { BellRing, PlusSquare, Share, Smartphone, X } from 'lucide-react'

interface IosInstallGuideModalProps {
  isOpen: boolean
  onClose: () => void
}

export function IosInstallGuideModal({
  isOpen,
  onClose,
}: IosInstallGuideModalProps) {
  if (!isOpen) return null

  return (
    <div
      id="ios-install-guide-modal"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#3B3028]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-guide-title"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up max-h-[92dvh] w-full max-w-[460px] overflow-y-auto rounded-t-3xl border border-[#F3ECE1] bg-[#FFFDF7] p-5 pb-7 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-[#E5DBCC] sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF6FF] px-3 py-1 text-[13px] font-black text-[#1E75C9]">
              <Smartphone className="h-3.5 w-3.5" />
              iOS Safari 開啟推播小貼士
            </span>
            <h2
              id="ios-guide-title"
              className="mt-2 text-[20px] leading-snug font-black text-[#3B3028]"
            >
              2 步加入主畫面，每日準時收通知 🔔
            </h2>
          </div>
          <button
            id="close-ios-guide-modal"
            type="button"
            onClick={onClose}
            aria-label="關閉教學"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F6F0E4] text-[#3B3028] transition active:scale-95"
          >
            <X className="h-5 w-5" strokeWidth={2.5} />
          </button>
        </div>

        {/* 核心一句口訣提示 */}
        <div className="mt-3 rounded-2xl border-[1.5px] border-[#FFE3A3] bg-[#FFF3D6] px-4 py-3 text-[15px] leading-relaxed font-black text-[#8A5A00]">
          💡 按底部「分享」按鈕 → 揀「加入主畫面」，再從桌面打開先收到通知呀！
        </div>

        {/* Step 1 */}
        <div className="mt-3.5 rounded-3xl border-[1.5px] border-[#F3ECE1] bg-white p-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FFB830] text-[15px] font-black text-[#3B3028]">
              1
            </span>
            <h3 className="text-[17px] font-black text-[#3B3028]">
              按 Safari 底部「分享」按鈕
            </h3>
          </div>

          <div className="mt-3 rounded-2xl border border-[#F3ECE1] bg-[#FFFDF7] px-4 py-3">
            <div className="flex items-center justify-between text-[#B3A79A]">
              <span className="text-[18px] font-bold">‹</span>
              <span className="text-[18px] font-bold">›</span>
              <div className="relative flex items-center justify-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EBF6FF] text-[#2884DC] ring-2 ring-[#5BB5FF]">
                  <Share className="h-5.5 w-5.5" strokeWidth={2.5} />
                </span>
                <span className="absolute -bottom-5 text-[11px] font-black whitespace-nowrap text-[#2884DC]">
                  按呢粒「分享」
                </span>
              </div>
              <span className="h-5 w-5 rounded border-2 border-[#E3D9CB]" />
              <span className="h-5 w-5 rounded border-2 border-[#E3D9CB]" />
            </div>
            <div className="mt-5 text-center text-[12px] font-bold text-[#786B5E]">
              Safari 畫面最底工具列
            </div>
          </div>
        </div>

        {/* Step 2 */}
        <div className="mt-3.5 rounded-3xl border-[1.5px] border-[#F3ECE1] bg-white p-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FFB830] text-[15px] font-black text-[#3B3028]">
              2
            </span>
            <h3 className="text-[17px] font-black text-[#3B3028]">
              揀「加入主畫面」，再從桌面打開 App
            </h3>
          </div>

          <div className="mt-3 space-y-2 rounded-2xl border border-[#F3ECE1] bg-[#FFFDF7] p-3">
            <div className="flex items-center justify-between rounded-xl px-3 py-1.5 text-[14px] font-medium text-[#9C8F82]">
              <span>拷貝連結</span>
              <span>⋯</span>
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-[#EFFBF5] px-3.5 py-2.5 text-[15px] font-black text-[#2D7A5B] ring-2 ring-[#52C498]">
              <span>加入主畫面</span>
              <PlusSquare className="h-5 w-5 text-[#52C498]" strokeWidth={2.5} />
            </div>
          </div>
        </div>

        <div className="mt-3.5 flex items-start gap-2.5 rounded-2xl bg-[#EFFBF5] px-3.5 py-3 text-[14px] font-bold text-[#2D7A5B]">
          <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-[#52C498]" />
          <span>
            從桌面打開「家校小助手」圖示後，開啟<strong>早上 06:00</strong>或<strong>黃昏 18:00</strong>開關就搞掂啦！
          </span>
        </div>

        <button
          id="btn-ios-guide-got-it"
          type="button"
          onClick={onClose}
          className="mt-4 flex min-h-[52px] w-full items-center justify-center rounded-full bg-[#FFB830] px-5 py-3 text-[17px] font-black text-[#3B3028] shadow-xs transition active:scale-95 hover:bg-[#F5A815]"
        >
          明白，我而家去加！🌻
        </button>
      </div>
    </div>
  )
}
