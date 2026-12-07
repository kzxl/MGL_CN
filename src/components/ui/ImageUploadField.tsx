import { ImagePlus, LoaderCircle, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'

import { Button } from '@/components/ui/Button'
import { ENTITY_IMAGE_ACCEPT, uploadEntityImage } from '@/lib/upload-image'

export interface ImageUploadFieldProps {
  label: string
  value?: string | null
  onChange: (url: string | null) => void
  hint?: string
  disabled?: boolean
  aspect?: 'video' | 'square'
}

/** Ảnh bìa 16:9 hoặc logo vuông, có upload, xem trước và gỡ ảnh. */
export function ImageUploadField({
  label,
  value,
  onChange,
  hint = 'JPEG, PNG hoặc WebP · tối đa 5 MB',
  disabled = false,
  aspect = 'video',
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  async function choose(file: File | undefined) {
    if (!file) return
    setError('')
    setUploading(true)
    try {
      onChange(await uploadEntityImage(file))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Không tải được ảnh.')
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div>
      <p className="mb-2 text-sm font-bold text-navy">{label}</p>
      <div
        className={`relative overflow-hidden rounded-xl border border-dashed border-border bg-background ${
          aspect === 'square' ? 'aspect-square max-w-[240px]' : 'aspect-[16/9]'
        }`}
      >
        {value ? (
          <img
            src={value}
            alt={`Xem trước ${label.toLowerCase()}`}
            className="size-full object-cover"
          />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 px-4 text-center text-text-muted">
            <ImagePlus aria-hidden="true" className="size-8" />
            <p className="text-sm font-semibold">Chưa có ảnh bìa</p>
            <p className="text-xs">Dùng ảnh ngang 16:9 để hiển thị đẹp hơn.</p>
          </div>
        )}
        {uploading && (
          <div className="absolute inset-0 flex items-center justify-center bg-navy/45 text-white">
            <LoaderCircle aria-hidden="true" className="size-7 animate-spin" />
            <span className="sr-only">Đang tải ảnh lên</span>
          </div>
        )}
        {value && !uploading && (
          <button
            type="button"
            aria-label="Gỡ ảnh bìa"
            title="Gỡ ảnh bìa"
            disabled={disabled}
            onClick={() => onChange(null)}
            className="absolute right-2 top-2 inline-flex size-9 items-center justify-center rounded-full bg-navy/75 text-white transition-colors hover:bg-error disabled:opacity-50"
          >
            <Trash2 aria-hidden="true" className="size-4" />
          </button>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-text-muted">{hint}</p>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          loading={uploading}
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
        >
          {value ? 'Đổi ảnh' : 'Tải ảnh lên'}
        </Button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={ENTITY_IMAGE_ACCEPT}
        className="sr-only"
        aria-label={`Chọn ${label.toLowerCase()}`}
        onChange={(event) => void choose(event.target.files?.[0])}
      />
      {error && (
        <p role="alert" className="mt-2 text-xs font-semibold text-error">
          {error}
        </p>
      )}
    </div>
  )
}
