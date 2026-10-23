export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed'

export interface ShareOptions {
  title: string
  text: string
  url: string
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

/**
 * Chia sẻ sự kiện:
 * - Ưu tiên Web Share API nếu trình duyệt hỗ trợ.
 * - Fallback: sao chép URL bằng Clipboard API.
 * - Không throw — trả kết quả để UI quyết định toast.
 */
export async function shareEvent(options: ShareOptions): Promise<ShareOutcome> {
  const nav: Navigator | undefined = typeof navigator === 'undefined' ? undefined : navigator

  if (nav && typeof nav.share === 'function') {
    try {
      await nav.share({ title: options.title, text: options.text, url: options.url })
      return 'shared'
    } catch (error) {
      // Người dùng đóng bảng share gốc → không phải lỗi
      if (isAbortError(error)) return 'cancelled'
      // Không có quyền share / trình duyệt lỗi → thử clipboard
    }
  }

  if (nav?.clipboard && typeof nav.clipboard.writeText === 'function') {
    try {
      await nav.clipboard.writeText(options.url)
      return 'copied'
    } catch {
      return 'failed'
    }
  }

  return 'failed'
}
