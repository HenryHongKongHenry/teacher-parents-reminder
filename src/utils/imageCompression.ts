export interface CompressedImageResult {
  file: File
  originalSize: number
  compressedSize: number
  width: number
  height: number
  wasCompressed: boolean
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${Math.round(kb)} KB`
  return `${(kb / 1024).toFixed(2)} MB`
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('無法解碼圖片'))
    }
    img.src = url
  })
}

/**
 * Compress an uploaded image on the client before sending to Supabase Storage.
 * Scales down proportionally to <= maxWidth (default 1280px) and re-encodes as JPEG (quality 0.8).
 */
export async function compressImageFile(
  file: File,
  options: { maxWidth?: number; quality?: number } = {},
): Promise<CompressedImageResult> {
  const maxWidth = options.maxWidth ?? 1280
  const quality = options.quality ?? 0.8

  try {
    const img = await loadImageElement(file)
    const origW = img.naturalWidth || img.width
    const origH = img.naturalHeight || img.height

    if (!origW || !origH) {
      return {
        file,
        originalSize: file.size,
        compressedSize: file.size,
        width: 0,
        height: 0,
        wasCompressed: false,
      }
    }

    const scale = origW > maxWidth ? maxWidth / origW : 1
    const targetW = Math.max(1, Math.round(origW * scale))
    const targetH = Math.max(1, Math.round(origH * scale))

    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH

    const ctx = canvas.getContext('2d')
    if (!ctx) {
      return {
        file,
        originalSize: file.size,
        compressedSize: file.size,
        width: origW,
        height: origH,
        wasCompressed: false,
      }
    }

    // Paint white backdrop so transparent PNGs convert cleanly to JPEG
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, targetW, targetH)
    ctx.drawImage(img, 0, 0, targetW, targetH)

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality),
    )

    if (!blob) {
      return {
        file,
        originalSize: file.size,
        compressedSize: file.size,
        width: origW,
        height: origH,
        wasCompressed: false,
      }
    }

    // Keep original if it was already smaller AND within width limit
    if (blob.size >= file.size && scale === 1) {
      return {
        file,
        originalSize: file.size,
        compressedSize: file.size,
        width: origW,
        height: origH,
        wasCompressed: false,
      }
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'reply-slip'
    const compressedFile = new File([blob], `${baseName}.jpg`, {
      type: 'image/jpeg',
      lastModified: Date.now(),
    })

    return {
      file: compressedFile,
      originalSize: file.size,
      compressedSize: compressedFile.size,
      width: targetW,
      height: targetH,
      wasCompressed: true,
    }
  } catch {
    // Graceful fallback if format cannot be drawn to canvas
    return {
      file,
      originalSize: file.size,
      compressedSize: file.size,
      width: 0,
      height: 0,
      wasCompressed: false,
    }
  }
}
