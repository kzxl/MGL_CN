import { Film, Loader2, Smile, Sticker, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { useToast } from '@/components/ui/toast-context'
import { uploadChatImage } from '@/features/chat/chat-service'
import {
  CHAT_GIFS,
  CHAT_STICKERS,
  EMOJI_GROUPS,
  type ChatSticker,
} from '@/features/chat/chat-stickers'
import { cn } from '@/lib/cn'

export interface ChatEmojiStickerPickerProps {
  onSelectEmoji: (emoji: string) => void
  onSelectSticker: (sticker: ChatSticker) => void
  onSelectGif?: (gifUrl: string) => void
  disabled?: boolean
  compact?: boolean
}

export function ChatEmojiStickerPicker({
  onSelectEmoji,
  onSelectSticker,
  onSelectGif,
  disabled = false,
  compact = false,
}: ChatEmojiStickerPickerProps) {
  const { toast } = useToast()
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'emoji' | 'sticker' | 'gif'>('emoji')
  const [uploadingGif, setUploadingGif] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const gifInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  async function handlePickGifFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !onSelectGif) return
    setUploadingGif(true)
    try {
      const url = await uploadChatImage(file)
      onSelectGif(url)
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Không thể tải GIF lên.', { variant: 'error' })
    } finally {
      setUploadingGif(false)
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        title="Icon, Sticker & GIF động"
        aria-label="Biểu tượng cảm xúc, Sticker và GIF"
        className={cn(
          'inline-flex shrink-0 items-center justify-center transition-colors disabled:opacity-50',
          compact
            ? 'size-9 rounded-full text-text-muted hover:bg-surface hover:text-navy'
            : 'size-11 rounded-lg border border-border bg-background text-navy hover:border-primary/40 hover:text-primary-strong',
          open && 'text-primary-strong',
        )}
      >
        <Smile aria-hidden="true" className={compact ? 'size-4' : 'size-5'} />
      </button>

      {open && (
        <div
          className={cn(
            'absolute bottom-full left-0 z-50 mb-2 overflow-hidden rounded-2xl border border-border bg-surface shadow-overlay',
            compact ? 'w-[300px]' : 'w-[340px]',
          )}
        >
          <div className="flex border-b border-border bg-background/60 p-1">
            <button
              type="button"
              onClick={() => setTab('emoji')}
              className={cn(
                'flex flex-1 items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-bold transition-colors',
                tab === 'emoji'
                  ? 'bg-surface text-navy shadow-2xs'
                  : 'text-text-muted hover:text-navy',
              )}
            >
              <Smile aria-hidden="true" className="size-3.5" />
              Emoji
            </button>
            <button
              type="button"
              onClick={() => setTab('sticker')}
              className={cn(
                'flex flex-1 items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-bold transition-colors',
                tab === 'sticker'
                  ? 'bg-surface text-navy shadow-2xs'
                  : 'text-text-muted hover:text-navy',
              )}
            >
              <Sticker aria-hidden="true" className="size-3.5" />
              Sticker
            </button>
            {onSelectGif && (
              <button
                type="button"
                onClick={() => setTab('gif')}
                className={cn(
                  'flex flex-1 items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-bold transition-colors',
                  tab === 'gif'
                    ? 'bg-surface text-navy shadow-2xs'
                    : 'text-text-muted hover:text-navy',
                )}
              >
                <Film aria-hidden="true" className="size-3.5" />
                GIF
              </button>
            )}
          </div>

          {tab === 'emoji' ? (
            <div className="max-h-60 space-y-2.5 overflow-y-auto p-2.5">
              {EMOJI_GROUPS.map((group) => (
                <div key={group.label}>
                  <p className="mb-1 px-1 text-[10px] font-bold uppercase tracking-wide text-text-muted">
                    {group.label}
                  </p>
                  <div className="grid grid-cols-8 gap-0.5">
                    {group.emojis.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => onSelectEmoji(emoji)}
                        className="flex size-8 items-center justify-center rounded-lg text-lg transition-transform hover:scale-110 hover:bg-background"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : tab === 'sticker' ? (
            <div className="grid max-h-64 grid-cols-3 gap-1.5 overflow-y-auto p-2.5">
              {CHAT_STICKERS.map((sticker) => (
                <button
                  key={sticker.id}
                  type="button"
                  onClick={() => onSelectSticker(sticker)}
                  className={cn(
                    'flex flex-col items-center justify-center gap-1 rounded-xl border p-2 text-center transition-transform hover:scale-[1.03] active:scale-95',
                    sticker.bg,
                  )}
                >
                  <span className="text-2xl leading-none">{sticker.emoji}</span>
                  <span className={cn('text-[10px] font-bold leading-tight', sticker.text)}>
                    {sticker.label}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-2.5 p-2.5">
              <p className="px-1 text-[10px] font-bold uppercase tracking-wide text-text-muted">
                Ảnh động Mỹ Lan
              </p>
              <div className="grid grid-cols-2 gap-2">
                {CHAT_GIFS.map((gif) => (
                  <button
                    key={gif.id}
                    type="button"
                    onClick={() => onSelectGif?.(gif.url)}
                    className="flex flex-col items-center gap-1 rounded-xl border border-border bg-background/70 p-2 transition-transform hover:scale-[1.02] hover:border-primary/40 active:scale-95"
                  >
                    <img
                      src={gif.url}
                      alt={gif.label}
                      className="size-20 object-contain"
                    />
                    <span className="text-[11px] font-bold text-navy">{gif.label}</span>
                  </button>
                ))}
              </div>
              <div className="border-t border-border pt-2">
                <input
                  ref={gifInputRef}
                  type="file"
                  accept="image/gif,image/webp"
                  onChange={(e) => void handlePickGifFile(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingGif}
                  onClick={() => gifInputRef.current?.click()}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-primary/40 bg-primary/5 py-2 text-xs font-bold text-primary-strong transition-colors hover:bg-primary/10 disabled:opacity-60"
                >
                  {uploadingGif ? (
                    <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                  ) : (
                    <Upload aria-hidden="true" className="size-3.5" />
                  )}
                  {uploadingGif ? 'Đang gửi GIF…' : 'Chọn file GIF từ máy để gửi ngay'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function StickerBubble({ sticker }: { sticker: ChatSticker }) {
  return (
    <div
      className={cn(
        'inline-flex flex-col items-center gap-1 rounded-2xl border px-4 py-3 text-center shadow-2xs',
        sticker.bg,
      )}
    >
      <span className="text-4xl leading-none">{sticker.emoji}</span>
      <span className={cn('text-xs font-extrabold', sticker.text)}>{sticker.label}</span>
    </div>
  )
}
