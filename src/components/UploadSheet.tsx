import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { SAMPLE_PDF_URL, SAMPLE_PHOTO_URL } from '../data/mockData'
import { isSupabaseConfigured } from '../lib/supabase'
import { uploadFileToPrivateStorage } from '../services/supabaseData'
import type { EventItem, FileType } from '../types'
import { getEventPrimaryDate } from '../types'
import { formatShortHKDate } from '../utils/date'
import { compressImageFile, formatBytes } from '../utils/imageCompression'

interface UploadSheetProps {
  event: EventItem | null
  parentId: string
  classId: string | null
  studentName: string
  isDemoPreview?: boolean
  onClose: () => void
  onSubmitComplete: (payload: {
    event_id: string
    parent_id: string
    class_id: string | null
    student_name: string
    parent_note: string
    file_path: string
    file_url: string
    file_type: FileType
    file_name: string
    file_size_label: string
  }) => Promise<void>
}

type UploadStage = 'idle' | 'compressing' | 'uploading' | 'saving' | 'done' | 'error'

const MAX_PDF_BYTES = 10 * 1024 * 1024

export function UploadSheet({
  event,
  parentId,
  classId,
  studentName,
  isDemoPreview = false,
  onClose,
  onSubmitComplete,
}: UploadSheetProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const filePickerInputRef = useRef<HTMLInputElement>(null)

  const [parentNote, setParentNote] = useState('')
  const [stage, setStage] = useState<UploadStage>('idle')
  const [progress, setProgress] = useState(0)
  const [compressionSummary, setCompressionSummary] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null)

  if (!event) return null

  const isBusy =
    stage === 'compressing' || stage === 'uploading' || stage === 'saving'
  const dueDate = getEventPrimaryDate(event)

  const processAndUploadFile = async (rawFile: File) => {
    setErrorMessage(null)
    setCompressionSummary(null)

    const isPdf =
      rawFile.type === 'application/pdf' ||
      rawFile.name.toLowerCase().endsWith('.pdf')
    const isImage = rawFile.type.startsWith('image/')

    if (!isPdf && !isImage) {
      setStage('error')
      setErrorMessage('只支援上載相片（JPG/PNG/WEBP）或 PDF 檔案呀。')
      return
    }

    if (isPdf && rawFile.size > MAX_PDF_BYTES) {
      setStage('error')
      setErrorMessage('PDF 檔案唔可以超過 10 MB，請壓縮後再試。')
      return
    }

    try {
      let fileToUpload = rawFile
      let sizeLabel = `${formatBytes(rawFile.size)} · ${isPdf ? 'PDF' : '相片'}`

      if (isImage) {
        setStage('compressing')
        setProgress(10)
        const compressed = await compressImageFile(rawFile, {
          maxWidth: 1280,
          quality: 0.8,
        })
        fileToUpload = compressed.file
        sizeLabel = `${formatBytes(compressed.compressedSize)} · 相片`
        if (compressed.wasCompressed) {
          setCompressionSummary(
            `已自動壓縮相片：${formatBytes(compressed.originalSize)} → ${formatBytes(compressed.compressedSize)}（寬度 ${compressed.width}px）`,
          )
        }
      }

      setStage('uploading')
      setProgress(15)
      let filePath: string
      let signedUrl: string

      if (isDemoPreview) {
        await new Promise((r) => setTimeout(r, 220))
        setProgress(85)
        const ext = isPdf ? 'pdf' : 'jpg'
        filePath = `submissions/${event.id}/${parentId}_${Date.now()}.${ext}`
        signedUrl = URL.createObjectURL(fileToUpload)
      } else {
        // Uploads to Private Storage bucket `school-files` at `submissions/{event_id}/{user_id}_{timestamp}.{ext}`
        const uploaded = await uploadFileToPrivateStorage(
          fileToUpload,
          { kind: 'submission', eventId: event.id, userId: parentId },
          (pct) => {
            setProgress(Math.min(92, Math.max(15, Math.round(15 + pct * 0.77))))
          },
        )
        filePath = uploaded.filePath
        signedUrl = uploaded.signedUrl
      }

      setStage('saving')
      setProgress(96)
      await onSubmitComplete({
        event_id: event.id,
        parent_id: parentId,
        class_id: classId,
        student_name: studentName,
        parent_note: parentNote.trim(),
        file_path: filePath,
        file_url: signedUrl,
        file_type: isPdf ? 'pdf' : 'image',
        file_name: fileToUpload.name,
        file_size_label: sizeLabel,
      })

      setUploadedFileName(fileToUpload.name)
      setProgress(100)
      setStage('done')
    } catch (err) {
      setStage('error')
      setErrorMessage(
        err instanceof Error ? err.message : '上傳過程出現錯誤，請重試。',
      )
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    void processAndUploadFile(file)
  }

  const handleDemoUpload = async (kind: FileType) => {
    setErrorMessage(null)
    setStage('compressing')
    setProgress(12)

    const shortTitle = event.title.slice(0, 8)
    const ext = kind === 'image' ? 'jpg' : 'pdf'
    const fileName = `${shortTitle}_${studentName}.${ext}`

    if (kind === 'image') {
      setCompressionSummary('已自動壓縮相片：2.84 MB → 240 KB（寬度 1280px）')
    }

    await new Promise((r) => window.setTimeout(r, 150))
    setStage('uploading')
    for (const pct of [38, 70, 92]) {
      setProgress(pct)
      await new Promise((r) => window.setTimeout(r, 110))
    }

    setStage('saving')
    setProgress(97)
    try {
      const sampleUrl = kind === 'image' ? SAMPLE_PHOTO_URL : SAMPLE_PDF_URL
      await onSubmitComplete({
        event_id: event.id,
        parent_id: parentId,
        class_id: classId,
        student_name: studentName,
        parent_note: parentNote.trim(),
        file_path: `submissions/${event.id}/${parentId}_${Date.now()}.${ext}`,
        file_url: sampleUrl,
        file_type: kind,
        file_name: fileName,
        file_size_label: kind === 'image' ? '240 KB · 相片' : '410 KB · PDF',
      })
      setUploadedFileName(fileName)
      setProgress(100)
      setStage('done')
    } catch (err) {
      setStage('error')
      setErrorMessage(err instanceof Error ? err.message : '提交失敗，請重試')
    }
  }

  const stageLabel =
    stage === 'compressing'
      ? '正在自動壓縮相片（≤ 1280px）…'
      : stage === 'uploading'
        ? `正在上傳至 Private Storage… ${progress}%`
        : stage === 'saving'
          ? '正在儲存提交紀錄…'
          : ''

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#3B3028]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-sheet-title"
      onClick={() => {
        if (!isBusy) onClose()
      }}
    >
      <div
        className="animate-sheet-up w-full max-w-[480px] rounded-t-3xl border border-[#F3ECE1] bg-[#FFFDF7] p-5 pb-7 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-[#E5DBCC] sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-block rounded-full bg-[#FFE8E8] px-3 py-1 text-[13px] font-black text-[#D64545]">
              📅 截止：{formatShortHKDate(dueDate)}
            </span>
            <h2
              id="upload-sheet-title"
              className="mt-2 text-[20px] leading-snug font-black text-[#3B3028]"
            >
              上傳回條：{event.title}
            </h2>
          </div>
          <button
            id="close-upload-sheet"
            type="button"
            disabled={isBusy}
            onClick={onClose}
            aria-label="關閉"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F6F0E4] text-[#3B3028] transition active:scale-95 disabled:opacity-40"
          >
            <X className="h-5 w-5" strokeWidth={2.5} />
          </button>
        </div>

        <input
          ref={cameraInputRef}
          id="camera-capture-input"
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleInputChange}
        />
        <input
          ref={filePickerInputRef}
          id="real-file-upload-input"
          type="file"
          accept="image/*,application/pdf"
          className="hidden"
          onChange={handleInputChange}
        />

        {stage === 'done' ? (
          <div
            id="upload-success-panel"
            className="animate-fade-in mt-5 rounded-3xl border-[1.5px] border-[#BFEBD7] bg-[#EFFBF5] p-5 text-center"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#52C498] text-white shadow-sm">
              <CheckCircle2 className="h-8 w-8" strokeWidth={2.6} />
            </div>
            <p className="mt-3 inline-flex items-center rounded-full bg-[#52C498] px-4 py-1 text-[14px] font-black text-white">
              已提交（待老師確認）
            </p>
            <p className="mt-2 text-[18px] font-black text-[#2D7A5B]">
              回條已成功上傳啦！🎉
            </p>
            {uploadedFileName && (
              <p className="mt-1 truncate text-[14px] font-medium text-[#468B6E]">
                {uploadedFileName}
              </p>
            )}
            {compressionSummary && (
              <p className="mt-2 rounded-2xl bg-white/85 px-3 py-1.5 text-[13px] font-bold text-[#2D7A5B]">
                {compressionSummary}
              </p>
            )}
            <button
              id="btn-upload-done-close"
              type="button"
              onClick={onClose}
              className="mt-4 flex min-h-[50px] w-full items-center justify-center rounded-full bg-[#52C498] px-5 py-2.5 text-[17px] font-black text-white shadow-xs transition active:scale-95"
            >
              完成返回
            </button>
          </div>
        ) : (
          <>
            <div className="mt-4">
              <label
                htmlFor="upload-parent-note"
                className="mb-1.5 block text-[15px] font-bold text-[#786B5E]"
              >
                💬 家長備註（選填）
              </label>
              <input
                id="upload-parent-note"
                type="text"
                disabled={isBusy}
                value={parentNote}
                onChange={(e) => setParentNote(e.target.value)}
                placeholder="例：小朋友對花生敏感／會準時出席"
                className="w-full rounded-2xl border-2 border-[#F3ECE1] bg-white px-4 py-3 text-[15px] font-medium text-[#3B3028] placeholder:text-[#A99D90] focus:border-[#FFB830] focus:outline-none disabled:opacity-60"
              />
            </div>

            {isBusy && (
              <div
                id="upload-progress-box"
                className="mt-4 rounded-3xl border border-[#C6E4FF] bg-[#EBF6FF] p-4"
              >
                <div className="flex items-center justify-between gap-2 text-[14px] font-black text-[#1E75C9]">
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-4.5 w-4.5 animate-spin" />
                    {stageLabel}
                  </span>
                  <span>{progress}%</span>
                </div>
                <div className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-white">
                  <div
                    className="h-full rounded-full bg-[#5BB5FF] transition-all duration-200"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                {compressionSummary && (
                  <p className="mt-2 flex items-center gap-1.5 text-[13px] font-bold text-[#1E75C9]">
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    {compressionSummary}
                  </p>
                )}
              </div>
            )}

            {stage === 'error' && errorMessage && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-2xl border border-[#FFD4D4] bg-[#FFF0F0] px-3.5 py-3 text-[14px] font-bold text-[#D64545]"
              >
                <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 gap-2.5">
              <button
                id="btn-open-camera"
                type="button"
                disabled={isBusy}
                onClick={() => cameraInputRef.current?.click()}
                className="flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-full bg-[#FFB830] px-5 py-3 text-[17px] font-black text-[#3B3028] shadow-sm transition active:scale-95 hover:bg-[#F5A815] disabled:opacity-50"
              >
                <Camera className="h-5.5 w-5.5" strokeWidth={2.4} />
                即刻影相上傳（自動壓縮）
              </button>

              <button
                id="btn-pick-real-file"
                type="button"
                disabled={isBusy}
                onClick={() => filePickerInputRef.current?.click()}
                className="flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-full border-2 border-[#FFB830] bg-white px-5 py-3 text-[16px] font-black text-[#9C6500] transition active:scale-95 hover:bg-[#FFF3D6] disabled:opacity-50"
              >
                <FolderOpen className="h-5 w-5" strokeWidth={2.4} />
                揀選手機相片或 PDF 檔案
              </button>
            </div>

            <p className="mt-2.5 text-center text-[13px] font-medium text-[#786B5E]">
              ✨ 相片會自動壓縮至 1280px（品質 80%）並加密存於 Private Storage；PDF 上限 10 MB。
            </p>

            {(!isSupabaseConfigured || isDemoPreview) && (
              <div className="mt-4 rounded-3xl border border-[#F3ECE1] bg-white p-3.5">
                <p className="mb-2 text-[13px] font-bold text-[#786B5E]">
                  🧸 預覽模式快捷試玩（免實體檔案即試上傳）
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    id="btn-demo-upload-photo"
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleDemoUpload('image')}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[#F3ECE1] bg-[#FFFDF7] px-3 py-2 text-[14px] font-black text-[#3B3028] transition active:scale-95 hover:border-[#FFB830]"
                  >
                    <ImageIcon className="h-4 w-4 text-[#5BB5FF]" />
                    示範簽名相片
                  </button>
                  <button
                    id="btn-demo-upload-pdf"
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleDemoUpload('pdf')}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[#F3ECE1] bg-[#FFFDF7] px-3 py-2 text-[14px] font-black text-[#3B3028] transition active:scale-95 hover:border-[#FF7A7A]"
                  >
                    <FileText className="h-4 w-4 text-[#FF7A7A]" />
                    示範 PDF 回條
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
