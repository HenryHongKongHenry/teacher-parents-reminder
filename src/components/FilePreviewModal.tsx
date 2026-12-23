import {
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  MessageSquareText,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { useState } from 'react'
import type { SubmissionRecord } from '../types'
import { formatSubmittedAt } from '../utils/date'

interface FilePreviewModalProps {
  submission: SubmissionRecord | null
  noticeTitle: string
  studentLabel?: string
  isAttachment?: boolean
  canTeacherConfirm?: boolean
  onConfirmReceipt?: (submissionId: string) => Promise<void>
  onClose: () => void
}

export function FilePreviewModal({
  submission,
  noticeTitle,
  studentLabel,
  isAttachment = false,
  canTeacherConfirm = false,
  onConfirmReceipt,
  onClose,
}: FilePreviewModalProps) {
  const [isZoomed, setIsZoomed] = useState(false)
  const [isConfirming, setIsConfirming] = useState(false)

  if (!submission) return null

  const isSvgDataPreview = submission.file_url.startsWith('data:image/svg+xml')
  const isNativePdf = submission.file_type === 'pdf' && !isSvgDataPreview
  const displayName =
    submission.file_name ??
    (submission.file_type === 'pdf'
      ? `${submission.student_name}_回條.pdf`
      : `${submission.student_name}_回條.jpg`)

  const handleConfirm = async () => {
    if (!onConfirmReceipt || isConfirming) return
    setIsConfirming(true)
    try {
      await onConfirmReceipt(submission.id)
    } finally {
      setIsConfirming(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#3B3028]/75 p-3 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up flex max-h-[92dvh] w-full max-w-[460px] flex-col overflow-hidden rounded-3xl border border-[#F3ECE1] bg-[#FFFDF7] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 border-b border-[#F3ECE1] bg-white px-4 py-3.5">
          <div className="min-w-0">
            <h2
              id="preview-modal-title"
              className="truncate text-[18px] font-black text-[#3B3028]"
            >
              {noticeTitle}
            </h2>
            <p className="mt-0.5 text-[13px] font-bold text-[#786B5E]">
              {isAttachment
                ? '校方附帶通告文件'
                : `${studentLabel ? `${studentLabel} · ` : ''}提交於 ${formatSubmittedAt(submission.submitted_at)}`}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {submission.file_type === 'image' && (
              <button
                id="btn-toggle-zoom"
                type="button"
                onClick={() => setIsZoomed((z) => !z)}
                aria-label={isZoomed ? '縮小相片' : '放大相片'}
                className="flex h-10 items-center gap-1 rounded-full bg-[#EBF6FF] px-3.5 text-[13px] font-black text-[#1E75C9] transition active:scale-95"
              >
                {isZoomed ? (
                  <>
                    <ZoomOut className="h-4 w-4" />
                    還原
                  </>
                ) : (
                  <>
                    <ZoomIn className="h-4 w-4" />
                    放大
                  </>
                )}
              </button>
            )}
            <button
              id="close-preview-modal"
              type="button"
              onClick={onClose}
              aria-label="關閉預覽"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F6F0E4] text-[#3B3028] transition active:scale-95"
            >
              <X className="h-5 w-5" strokeWidth={2.5} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-[#F6F0E4] p-3">
          {isNativePdf ? (
            <div className="flex flex-col gap-3">
              <iframe
                src={submission.file_url}
                title={displayName}
                className="h-[48dvh] w-full rounded-2xl border border-[#F3ECE1] bg-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <a
                  id="btn-open-pdf-tab"
                  href={submission.file_url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-white px-3 py-2 text-[14px] font-black text-[#1E75C9] shadow-xs ring-1 ring-[#F3ECE1] transition active:scale-95"
                >
                  <ExternalLink className="h-4 w-4" />
                  瀏覽器開啟 PDF
                </a>
                <a
                  id="btn-download-pdf"
                  href={submission.file_url}
                  download={displayName}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-[#3B3028] px-3 py-2 text-[14px] font-black text-white shadow-xs transition active:scale-95"
                >
                  <Download className="h-4 w-4" />
                  下載 PDF
                </a>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className={isZoomed ? 'overflow-auto' : ''}>
                <img
                  src={submission.file_url}
                  alt={displayName}
                  onClick={() => {
                    if (submission.file_type === 'image') setIsZoomed((z) => !z)
                  }}
                  className={`mx-auto rounded-2xl border border-[#F3ECE1] bg-white object-contain shadow-xs transition-all duration-200 ${
                    submission.file_type === 'image' ? 'cursor-zoom-in' : ''
                  } ${isZoomed ? 'w-[185%] max-w-none cursor-zoom-out' : 'w-full'}`}
                />
              </div>

              {submission.file_type === 'pdf' && (
                <div className="grid grid-cols-2 gap-2">
                  <a
                    id="btn-open-pdf-tab"
                    href={submission.file_url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-white px-3 py-2 text-[14px] font-black text-[#1E75C9] shadow-xs ring-1 ring-[#F3ECE1] transition active:scale-95"
                  >
                    <ExternalLink className="h-4 w-4" />
                    瀏覽器開啟 PDF
                  </a>
                  <a
                    id="btn-download-pdf"
                    href={submission.file_url}
                    download={displayName}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-[#3B3028] px-3 py-2 text-[14px] font-black text-white shadow-xs transition active:scale-95"
                  >
                    <Download className="h-4 w-4" />
                    下載 PDF
                  </a>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="border-t border-[#F3ECE1] bg-white px-4 py-3.5">
          {submission.parent_note && (
            <div className="mb-3 flex items-start gap-2 rounded-2xl bg-[#FFFDF7] px-3.5 py-2.5 text-[14px] text-[#3B3028] ring-1 ring-[#F3ECE1]">
              <MessageSquareText className="mt-0.5 h-4 w-4 shrink-0 text-[#5BB5FF]" />
              <div>
                <span className="font-black">
                  {isAttachment ? '通告說明：' : '家長備註：'}
                </span>
                <span className="font-medium">{submission.parent_note}</span>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 truncate text-[14px] font-black text-[#3B3028]">
                {submission.file_type === 'pdf' && (
                  <FileText className="h-4 w-4 shrink-0 text-[#FF7A7A]" />
                )}
                <span className="truncate">{displayName}</span>
              </p>
              {submission.file_size_label && (
                <p className="text-[12px] font-bold text-[#786B5E]">
                  {submission.file_size_label}
                </p>
              )}
            </div>

            {!isAttachment &&
              (submission.status === 'verified' ? (
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#52C498] px-3.5 py-1.5 text-[13px] font-black text-white">
                  <CheckCircle2 className="h-4 w-4" strokeWidth={2.5} />
                  已收妥
                </span>
              ) : (
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#FFF3D6] px-3.5 py-1.5 text-[13px] font-black text-[#9C6500]">
                  <Clock className="h-4 w-4" strokeWidth={2.5} />
                  已提交 · 待確認
                </span>
              ))}
          </div>

          {canTeacherConfirm &&
            submission.status !== 'verified' &&
            onConfirmReceipt && (
              <button
                id="btn-modal-confirm-receipt"
                type="button"
                disabled={isConfirming}
                onClick={() => void handleConfirm()}
                className="mt-3 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#52C498] px-4 py-3 text-[17px] font-black text-white shadow-sm transition active:scale-95 hover:bg-[#41B086] disabled:opacity-60"
              >
                {isConfirming ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-5 w-5" strokeWidth={2.5} />
                )}
                確認已收妥
              </button>
            )}
        </div>
      </div>
    </div>
  )
}
