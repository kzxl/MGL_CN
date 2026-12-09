import { Smile, Sticker } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { CHAT_STICKERS, EMOJI_GROUPS, type ChatSticker } from '@/features/chat/chat-stickers'
import { cn } from '@/lib/cn'

export interface ChatEmojiStickerPickerProps {
  onSelectEmoji: (emoji: string) => void
  onSelectSticker: (sticker: ChatSticker) => void
  disabled?: boolean
  compact?: boolean
}

export function ChatEmojiStickerPicker({
  onSelectEmoji,
  onSelectSticker,
  disabled = false,
  compact = false,
}: ChatEmojiStickerPickerProps) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'emoji' | 'sticker'>('emoji')
  const containerRef = useRef<HTMLDivElement>(null)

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

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        title="Biểu tượng cảm xúc & Sticker"
        aria-label="Biểu tượng cảm xúc và Sticker"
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
            compact ? 'w-[290px]' : 'w-[330px]',
          )}
        >
          <div className="flex border-b border-border bg-background/60 p-1">
            <button
              type="button"
              onClick={() => setTab('emoji')}
              className={cn(
                'flex flex-1 items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-bold transition-colors',
                tab === 'emoji'
                  ? 'bg-surface text-navy shadow-2xs'
                  : 'text-text-muted hover:text-navy',
              )}
            >
              <Smile aria-hidden="true" className="size-3.5" />
              Icon / Emoji
            </button>
            <button
              type="button"
              onClick={() => setTab('sticker')}
              className={cn(
                'flex flex-1 items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-bold transition-colors',
                tab === 'sticker'
                  ? 'bg-surface text-navy shadow-2xs'
                  : 'text-text-muted hover:text-navy',
              )}
            >
              <Sticker aria-hidden="true" className="size-3.5" />
              Sticker vui
            </button>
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
          ) : (
            <div className="grid max-h-64 grid-cols-3 gap-1.5 overflow-y-auto p-2.5">
              {CHAT_STICKERS.map((sticker) => (
                <button
                  key={sticker.id}
                  type="button"
                  onClick={() => {
                    onSelectSticker(sticker)
                    setOpen(false)
                  }}
                  className={cn(
                    'flex flex-col items-center justify-center gap-1 rounded-xl border p-2 text-center transition-transform hover:scale-[1.03]',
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
