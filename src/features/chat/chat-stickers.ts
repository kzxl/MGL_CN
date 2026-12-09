export interface ChatSticker {
  id: string
  emoji: string
  label: string
  bg: string
  text: string
}

export interface ChatGifItem {
  id: string
  label: string
  url: string
}

export const CHAT_GIFS: ChatGifItem[] = [
  { id: 'mascot-wave', label: 'Xin chào!', url: '/assets/brand/ai-mascot-wave.webp' },
  { id: 'mascot-think', label: 'Đang suy nghĩ…', url: '/assets/brand/ai-mascot-think.webp' },
]

export const CHAT_STICKERS: ChatSticker[] = [
  { id: 'ok', emoji: '👌', label: 'OK luôn!', bg: 'bg-teal/15 border-teal/30', text: 'text-teal' },
  { id: 'thanks', emoji: '🙏', label: 'Cảm ơn nhiều!', bg: 'bg-primary/10 border-primary/25', text: 'text-primary-strong' },
  { id: 'morning', emoji: '☀️', label: 'Chào buổi sáng!', bg: 'bg-amber-100 border-amber-300', text: 'text-amber-800' },
  { id: 'awesome', emoji: '🔥', label: 'Quá đỉnh!', bg: 'bg-orange-100 border-orange-300', text: 'text-orange-700' },
  { id: 'working', emoji: '💻', label: 'Đang xử lý nhé', bg: 'bg-sky-100 border-sky-300', text: 'text-sky-800' },
  { id: 'fighting', emoji: '💪', label: 'Cố lên cả nhà!', bg: 'bg-rose-100 border-rose-300', text: 'text-rose-700' },
  { id: 'haha', emoji: '😂', label: 'Haha vui quá', bg: 'bg-yellow-100 border-yellow-300', text: 'text-yellow-800' },
  { id: 'coffee', emoji: '☕', label: 'Đi cà phê không?', bg: 'bg-amber-50 border-amber-200', text: 'text-amber-900' },
  { id: 'congrats', emoji: '🎉', label: 'Chúc mừng!', bg: 'bg-purple-100 border-purple-300', text: 'text-purple-800' },
  { id: 'clap', emoji: '👏', label: 'Tuyệt vời!', bg: 'bg-emerald-100 border-emerald-300', text: 'text-emerald-800' },
  { id: 'hungry', emoji: '🍜', label: 'Đi ăn trưa thôi', bg: 'bg-red-50 border-red-200', text: 'text-red-700' },
  { id: 'bye', emoji: '👋', label: 'Hẹn gặp lại!', bg: 'bg-indigo-100 border-indigo-300', text: 'text-indigo-800' },
]

export const EMOJI_GROUPS: Array<{ label: string; emojis: string[] }> = [
  {
    label: 'Phổ biến',
    emojis: ['😀', '😄', '😁', '😂', '🤣', '😊', '😍', '🥰', '😎', '🤔', '😅', '🙌', '👍', '👏', '❤️', '🔥'],
  },
  {
    label: 'Cử chỉ',
    emojis: ['👌', '✌️', '🤝', '🙏', '💪', '👋', '🫡', '🫶', '🎉', '✨', '💯', '🚀', '⭐', '🏆', '✅', '📌'],
  },
  {
    label: 'Công việc & CLB',
    emojis: ['💻', '📱', '📝', '📅', '☕', '🍜', '⚽', '🏸', '🏃', '📸', '🎸', '📚', '🌱', '🎁', '💡', '⚡'],
  },
]

const STICKER_PATTERN = /^\[STICKER:([a-z0-9_-]+)\]$/i

export function encodeSticker(stickerId: string): string {
  return `[STICKER:${stickerId}]`
}

export function parseStickerMessage(content: string): ChatSticker | null {
  const match = content.trim().match(STICKER_PATTERN)
  if (!match) return null
  const id = match[1].toLowerCase()
  return CHAT_STICKERS.find((s) => s.id === id) ?? null
}

export function formatChatPreview(content: string | null | undefined, hasImage?: boolean): string {
  if (!content) return hasImage ? '[Hình ảnh]' : ''
  const sticker = parseStickerMessage(content)
  if (sticker) return `${sticker.emoji} ${sticker.label}`
  return content
}
