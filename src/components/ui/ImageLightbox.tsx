import { useEffect } from 'react'
import { ExternalLink, X } from 'lucide-react'

export interface LightboxImage {
  src: string
  title?: string
  subtitle?: string
}

export interface ImageLightboxProps {
  image: LightboxImage | null
  onClose: () => void
}

/**
 * Modal hiển thị ảnh phóng to (Lightbox) dùng chung cho toàn bộ hệ thống.
 * Hỗ trợ phím Escape, click outside, mở ảnh gốc trong thẻ mới.
 */
export function ImageLightbox({ image, onClose }: ImageLightboxProps) {
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    if (image) {
      document.addEventListener('keydown', handleKeyDown)
      const originalOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
      return () => {
        document.removeEventListener('keydown', handleKeyDown)
        document.body.style.overflow = originalOverflow
      }
    }
  }, [image, onClose])

  if (!image) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={image.title || 'Xem ảnh phóng to'}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92vh] max-w-5xl flex-col items-center animate-in fade-in zoom-in-95 duration-200"
      >
        <div className="flex w-full items-center justify-between pb-3 text-white">
          <div className="min-w-0 pr-4">
            {image.title && (
              <h3 className="font-heading text-base font-bold sm:text-lg truncate">
                {image.title}
              </h3>
            )}
            {image.subtitle && (
              <p className="text-xs text-white/70 truncate">{image.subtitle}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <a
              href={image.src}
              target="_blank"
              rel="noreferrer"
              title="Mở ảnh gốc trong thẻ mới"
              className="inline-flex size-9 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
            >
              <ExternalLink className="size-4" />
            </a>
            <button
              type="button"
              onClick={onClose}
              title="Đóng (Escape)"
              aria-label="Đóng"
              className="inline-flex size-9 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>
        <div className="flex max-h-[80vh] items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-black/50 shadow-2xl">
          <img
            src={image.src}
            alt={image.title || 'Xem ảnh phóng to'}
            className="max-h-[80vh] max-w-full object-contain"
          />
        </div>
      </div>
    </div>
  )
}
