import type { ClipboardEvent as ReactClipboardEvent } from 'react'

/** Trích xuất file ảnh đầu tiên từ sự kiện dán (Ctrl+V / Cmd+V). */
export function extractPastedImageFile(
  event: ReactClipboardEvent | ClipboardEvent,
): File | null {
  const items = event.clipboardData?.items
  if (!items) return null
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i]
    if (item && item.kind === 'file' && item.type.startsWith('image/')) {
      const file = item.getAsFile()
      if (file) {
        if (!file.name || file.name === 'image.png') {
          const ext =
            file.type === 'image/jpeg'
              ? 'jpg'
              : file.type === 'image/webp'
                ? 'webp'
                : file.type === 'image/gif'
                  ? 'gif'
                  : 'png'
          return new File([file], `pasted-${Date.now()}.${ext}`, { type: file.type })
        }
        return file
      }
    }
  }
  return null
}
