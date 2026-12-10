import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Download, X } from 'lucide-react'

export interface LightboxImage {
  src: string
  title?: string
  subtitle?: string
  mediaType?: 'IMAGE' | 'VIDEO'
}

export interface ImageLightboxProps {
  image: LightboxImage | null
  onClose: () => void
}

function isVideoUrl(src: string, mediaType?: 'IMAGE' | 'VIDEO'): boolean {
  if (mediaType === 'VIDEO') return true
  if (mediaType === 'IMAGE') return false
  return /\.(mp4|webm|mov)(?:$|\?)/i.test(src)
}

/**
 * Modal hiển thị ảnh & video phóng to (Lightbox) dùng chung cho toàn bộ hệ thống.
 * Render qua Portal (z-[120]) để đè gọn lên cả drawer chat; hỗ trợ nhấn Esc hoặc bấm nền để đóng nhanh.
 */
export function ImageLightbox({ image, onClose }: ImageLightboxProps) {
  useEffect(() => {
    if (!image) return
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        e.stopImmediatePropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown, true)
    const originalOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true)
      document.body.style.overflow = originalOverflow
    }
  }, [image, onClose])

  if (!image) return null

  const video = isVideoUrl(image.src, image.mediaType)

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={image.title || (video ? 'Xem video phóng to' : 'Xem ảnh phóng to')}
      onClick={onClose}
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92vh] max-w-5xl flex-col items-center animate-in fade-in zoom-in-95 duration-200"
      >
        <div className="flex w-full items-center justify-between gap-4 pb-3 text-white">
          <div className="min-w-0 pr-2">
            {image.title && (
              <h3 className="truncate font-heading text-base font-bold sm:text-lg">
                {image.title}
              </h3>
            )}
            {image.subtitle && (
              <p className="truncate text-xs text-white/70">{image.subtitle}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/80 sm:inline-block">
              Nhấn Esc để đóng
            </span>
            <a
              href={image.src}
              download
              title="Tải xuống"
              aria-label="Tải xuống"
              className="inline-flex size-9 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
            >
              <Download className="size-4" />
            </a>
            <button
              type="button"
              onClick={onClose}
              title="Đóng (Esc)"
              aria-label="Đóng"
              className="inline-flex size-9 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>
        <div className="flex max-h-[82vh] items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-black/60 shadow-2xl">
          {video ? (
            <video
              src={image.src}
              controls
              autoPlay
              playsInline
              className="max-h-[82vh] max-w-[90vw] object-contain"
            />
          ) : (
            <img
              src={image.src}
              alt={image.title || 'Xem ảnh phóng to'}
              className="max-h-[82vh] max-w-[90vw] object-contain"
            />
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
