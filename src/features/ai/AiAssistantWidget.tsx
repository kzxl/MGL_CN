import { useEffect, useRef, useState } from 'react'
import { Headset, RotateCcw, Send, Sparkles, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { useAuth } from '@/features/auth/AuthContext'
import { apiRequest, isApiMode } from '@/lib/api-client'
import { cn } from '@/lib/cn'

const MASCOT_WAVE_SRC = '/assets/brand/ai-mascot-wave.webp'
const MASCOT_THINK_SRC = '/assets/brand/ai-mascot-think.webp'

interface AssistantMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  error?: boolean
}

const QUICK_PROMPTS = [
  'Hiện có những câu lạc bộ nào?',
  'Sự kiện nào đang mở đăng ký?',
  'Tôi đang tham gia CLB nào?',
  'Hướng dẫn tham gia & chat CLB',
]

/**
 * Cửa sổ Trợ lý AI nổi góc dưới phải — chỉ tra cứu thông tin nội bộ trên cổng Mỹ Lan Connect.
 */
export function AiAssistantWidget() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<AssistantMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    // Preload animation suy nghĩ để chuyển trạng thái tức thì không bị chớp
    const img = new Image()
    img.src = MASCOT_THINK_SRC
  }, [])

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages.length, loading, open])

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }, [open])

  if (!user || !isApiMode()) return null

  const sendQuestion = async (rawText: string) => {
    const question = rawText.trim()
    if (!question || loading) return

    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: question,
    }
    const history = messages
      .filter((m) => !m.error)
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }))

    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setLoading(true)

    try {
      const res = await apiRequest<{ data: { reply: string } }>('/ai/assistant/chat', {
        method: 'POST',
        body: JSON.stringify({ message: question, history }),
      })
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.data.reply,
        },
      ])
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content:
            err instanceof Error
              ? err.message
              : 'Không thể kết nối Trợ lý AI lúc này. Vui lòng thử lại sau.',
          error: true,
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    void sendQuestion(input)
  }

  return (
    <>
      {/* Phiên chat nổi với Trợ lý AI */}
      {open && (
        <div
          role="dialog"
          aria-label="Trợ lý AI Mỹ Lan Connect"
          className={cn(
            'animate-mascot-pop-in fixed bottom-36 right-3 z-50 flex h-[min(540px,calc(100dvh-10rem))] w-[min(390px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-overlay',
            'lg:bottom-28 lg:right-6',
          )}
        >
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between gap-2 bg-gradient-to-r from-navy via-navy to-[#22476b] px-4 py-3 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white/15 p-0.5">
                <img
                  src={loading ? MASCOT_THINK_SRC : MASCOT_WAVE_SRC}
                  alt="Linh vật Trợ lý Mỹ Lan Connect"
                  className="size-10 object-contain"
                />
              </span>
              <div className="min-w-0">
                <h2 className="truncate font-heading text-sm font-bold">Trợ lý Mỹ Lan Connect</h2>
                <p className="truncate text-[11px] text-white/75">
                  {loading ? 'Đang suy nghĩ & tra cứu…' : 'Tra cứu nội bộ sự kiện, CLB & hướng dẫn'}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  title="Bắt đầu cuộc hội thoại mới"
                  aria-label="Làm mới hội thoại"
                  className="inline-flex size-8 items-center justify-center rounded-lg text-white/80 transition-colors hover:bg-white/15 hover:text-white"
                >
                  <RotateCcw aria-hidden="true" className="size-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Thu gọn"
                aria-label="Đóng trợ lý AI"
                className="inline-flex size-8 items-center justify-center rounded-lg text-white/80 transition-colors hover:bg-white/15 hover:text-white"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </div>
          </div>

          {/* Nội dung hội thoại */}
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-background/40 p-3.5">
            {messages.length === 0 ? (
              <div className="space-y-4 py-2">
                <div className="flex items-start gap-3 rounded-xl border border-border bg-surface p-3.5 shadow-sm">
                  <img
                    src={MASCOT_WAVE_SRC}
                    alt="Linh vật Mỹ Lan Connect vẫy chào"
                    className="size-16 shrink-0 object-contain drop-shadow-sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-navy">
                      <Sparkles aria-hidden="true" className="size-3.5 text-primary" />
                      <span className="text-xs font-bold">Xin chào {user.fullName}!</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-text-muted">
                      Mình là trợ lý AI nội bộ của{' '}
                      <strong className="text-navy">Mỹ Lan Connect</strong> — hỏi mình về sự kiện,
                      CLB, lịch sinh hoạt, vé QR, Hội MHC hay cách dùng cổng nhé!
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="px-1 text-[11px] font-bold uppercase tracking-wide text-text-muted">
                    Gợi ý câu hỏi nhanh
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {QUICK_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendQuestion(prompt)}
                        className="rounded-xl border border-border bg-surface px-3 py-2 text-left text-xs font-semibold text-navy transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-primary-strong"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}
                >
                  <div
                    className={cn(
                      'max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm',
                      msg.role === 'user'
                        ? 'rounded-tr-sm bg-primary text-white'
                        : msg.error
                          ? 'rounded-tl-sm border border-error/30 bg-error/5 text-error'
                          : 'rounded-tl-sm border border-border bg-surface text-text',
                    )}
                  >
                    {msg.content}
                  </div>
                </div>
              ))
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2.5 rounded-2xl rounded-tl-sm border border-border bg-surface px-3 py-2 text-xs text-text-muted shadow-sm">
                  <img
                    src={MASCOT_THINK_SRC}
                    alt="Đang suy nghĩ"
                    className="size-12 shrink-0 object-contain"
                  />
                  <span>Đang suy nghĩ & tra cứu dữ liệu nội bộ…</span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Thanh nhập câu hỏi */}
          <form onSubmit={handleSubmit} className="shrink-0 border-t border-border bg-surface p-2.5">
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                maxLength={1000}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Hỏi về sự kiện, CLB, lịch sinh hoạt…"
                className="h-10 flex-1 rounded-xl border border-border bg-background px-3 text-xs outline-none focus:border-primary"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Gửi câu hỏi"
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white transition-colors hover:bg-primary-strong disabled:opacity-50"
              >
                <Send aria-hidden="true" className="size-4" />
              </button>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2 px-0.5">
              <p className="text-[10px] text-text-muted">
                AI nội bộ · Tra cứu Mỹ Lan Connect
              </p>
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  void navigate('/chat?support=1')
                }}
                className="inline-flex items-center gap-1 rounded-md bg-teal/10 px-2 py-1 text-[11px] font-bold text-teal transition-colors hover:bg-teal hover:text-white"
              >
                <Headset aria-hidden="true" className="size-3.5" />
                Chat hỗ trợ Admin
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Linh vật Trợ lý AI 3D chuyển động thật (vẫy tay / suy nghĩ) ở góc dưới phải */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? 'Đóng Trợ lý AI Mỹ Lan Connect' : 'Mở Trợ lý AI Mỹ Lan Connect'}
        title="Trợ lý AI Mỹ Lan Connect"
        className={cn(
          'group fixed bottom-20 right-3 z-50 flex flex-col items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary',
          'lg:bottom-5 lg:right-6',
        )}
      >
        {!open && (
          <span className="pointer-events-none mb-1 hidden translate-y-1 whitespace-nowrap rounded-full border border-border bg-surface px-3 py-1 text-[11px] font-bold text-navy opacity-0 shadow-card transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100 sm:block">
            Cần mình giúp gì không? ✨
          </span>
        )}
        <div className="relative flex flex-col items-center">
          <img
            src={loading ? MASCOT_THINK_SRC : MASCOT_WAVE_SRC}
            alt="Trợ lý AI Mỹ Lan Connect"
            className={cn(
              'size-[72px] select-none object-contain drop-shadow-md transition-transform duration-200 sm:size-[88px]',
              open ? 'scale-95' : 'group-hover:scale-110',
            )}
          />
          {open && (
            <span className="absolute -right-1 -top-1 flex size-6 items-center justify-center rounded-full bg-navy text-white shadow-md">
              <X aria-hidden="true" className="size-3.5" />
            </span>
          )}
        </div>
      </button>
    </>
  )
}
