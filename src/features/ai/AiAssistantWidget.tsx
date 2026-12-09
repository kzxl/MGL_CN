import { useCallback, useEffect, useRef, useState } from 'react'
import { Headset, RotateCcw, Send, Sparkles, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { useAuth } from '@/features/auth/AuthContext'
import { apiRequest, isApiMode } from '@/lib/api-client'
import { cn } from '@/lib/cn'

const MASCOT_WAVE_SRC = '/assets/brand/ai-mascot-wave.webp'
const MASCOT_THINK_SRC = '/assets/brand/ai-mascot-think.webp'
const MASCOT_POS_KEY = 'mylan-connect:ai-mascot-pos:v1'
const DRAG_THRESHOLD_PX = 6

interface AssistantMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  error?: boolean
}

interface MascotPos {
  x: number
  y: number
}

const QUICK_PROMPTS = [
  'Hiện có những câu lạc bộ nào?',
  'Sự kiện nào đang mở đăng ký?',
  'Tôi đang tham gia CLB nào?',
  'Hướng dẫn tham gia & chat CLB',
]

function getMascotSize() {
  if (typeof window === 'undefined') return 88
  return window.innerWidth >= 640 ? 88 : 72
}

function getDefaultPos(): MascotPos {
  if (typeof window === 'undefined') return { x: 16, y: 16 }
  const size = getMascotSize()
  const rightMargin = window.innerWidth >= 1024 ? 24 : 12
  const bottomMargin = window.innerWidth >= 1024 ? 20 : 84
  return {
    x: Math.max(8, window.innerWidth - size - rightMargin),
    y: Math.max(8, window.innerHeight - size - bottomMargin),
  }
}

function clampPos(pos: MascotPos): MascotPos {
  if (typeof window === 'undefined') return pos
  const size = getMascotSize()
  const maxX = Math.max(8, window.innerWidth - size - 8)
  const maxY = Math.max(8, window.innerHeight - size - (window.innerWidth >= 1024 ? 8 : 68))
  return {
    x: Math.min(Math.max(8, pos.x), maxX),
    y: Math.min(Math.max(8, pos.y), maxY),
  }
}

function readSavedPos(): MascotPos {
  try {
    const raw = window.localStorage.getItem(MASCOT_POS_KEY)
    if (!raw) return getDefaultPos()
    const parsed = JSON.parse(raw) as Partial<MascotPos>
    if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
      return clampPos({ x: parsed.x, y: parsed.y })
    }
  } catch {
    // Bỏ qua nếu localStorage không khả dụng
  }
  return getDefaultPos()
}

/**
 * Cửa sổ Trợ lý AI nổi có thể kéo thả tự do — chỉ tra cứu thông tin nội bộ trên cổng Mỹ Lan Connect.
 */
export function AiAssistantWidget() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<AssistantMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [pos, setPos] = useState<MascotPos>(() => readSavedPos())
  const [dragging, setDragging] = useState(false)

  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const dragStateRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    originX: number
    originY: number
    moved: boolean
  } | null>(null)
  const suppressClickRef = useRef(false)

  useEffect(() => {
    const img = new Image()
    img.src = MASCOT_THINK_SRC
  }, [])

  useEffect(() => {
    const onResize = () => {
      setPos((current) => clampPos(current))
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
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

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return
      event.currentTarget.setPointerCapture(event.pointerId)
      dragStateRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originX: pos.x,
        originY: pos.y,
        moved: false,
      }
    },
    [pos.x, pos.y],
  )

  const handlePointerMove = useCallback((event: React.PointerEvent<HTMLButtonElement>) => {
    const state = dragStateRef.current
    if (!state || state.pointerId !== event.pointerId) return
    const dx = event.clientX - state.startX
    const dy = event.clientY - state.startY
    if (!state.moved && Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) {
      state.moved = true
      setDragging(true)
    }
    if (state.moved) {
      const next = clampPos({ x: state.originX + dx, y: state.originY + dy })
      setPos(next)
    }
  }, [])

  const finishDrag = useCallback((event: React.PointerEvent<HTMLButtonElement>) => {
    const state = dragStateRef.current
    if (!state || state.pointerId !== event.pointerId) return
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    if (state.moved) {
      suppressClickRef.current = true
      const dx = event.clientX - state.startX
      const dy = event.clientY - state.startY
      const finalPos = clampPos({ x: state.originX + dx, y: state.originY + dy })
      setPos(finalPos)
      try {
        window.localStorage.setItem(MASCOT_POS_KEY, JSON.stringify(finalPos))
      } catch {
        // Bỏ qua nếu localStorage không khả dụng
      }
      setTimeout(() => {
        suppressClickRef.current = false
      }, 60)
    }
    dragStateRef.current = null
    setDragging(false)
  }, [])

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

  // Tính vị trí cửa sổ chat nổi thông minh theo vị trí hiện tại của linh vật
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  const mascotSize = getMascotSize()
  const dialogWidth = Math.min(390, vw - 24)
  const dialogHeight = Math.min(540, vh - 120)
  const dialogLeft = Math.min(
    Math.max(12, pos.x + mascotSize / 2 > vw / 2 ? pos.x + mascotSize - dialogWidth : pos.x),
    Math.max(12, vw - dialogWidth - 12),
  )
  const spaceAbove = pos.y - 12
  const dialogTop =
    spaceAbove >= dialogHeight
      ? pos.y - dialogHeight - 10
      : Math.min(Math.max(12, pos.y + mascotSize + 10), Math.max(12, vh - dialogHeight - 12))

  return (
    <>
      {/* Phiên chat nổi với Trợ lý AI — tự căn vị trí đẹp cạnh linh vật */}
      {open && (
        <div
          role="dialog"
          aria-label="Trợ lý AI Mỹ Lan Connect"
          style={{
            left: `${dialogLeft}px`,
            top: `${dialogTop}px`,
            width: `${dialogWidth}px`,
            height: `${dialogHeight}px`,
          }}
          className="animate-mascot-pop-in fixed z-50 flex flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-overlay"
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
              <p className="text-[10px] text-text-muted">AI nội bộ · Tra cứu Mỹ Lan Connect</p>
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

      {/* Linh vật Trợ lý AI 3D kéo thả tự do mọi vị trí trên màn hình */}
      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onClick={() => {
          if (suppressClickRef.current) return
          setOpen((prev) => !prev)
        }}
        style={{
          left: `${pos.x}px`,
          top: `${pos.y}px`,
          touchAction: 'none',
        }}
        aria-label={open ? 'Đóng Trợ lý AI Mỹ Lan Connect' : 'Mở Trợ lý AI Mỹ Lan Connect'}
        title="Bấm để trò chuyện · Kéo để dời vị trí"
        className={cn(
          'group fixed z-50 flex select-none flex-col items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary',
          dragging ? 'cursor-grabbing' : 'cursor-grab',
        )}
      >
        {!open && !dragging && (
          <span className="pointer-events-none absolute -top-9 hidden translate-y-1 whitespace-nowrap rounded-full border border-border bg-surface px-3 py-1 text-[11px] font-bold text-navy opacity-0 shadow-card transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100 sm:block">
            Cần mình giúp gì không? ✨
          </span>
        )}
        <div className="relative flex flex-col items-center">
          <img
            src={loading ? MASCOT_THINK_SRC : MASCOT_WAVE_SRC}
            alt="Trợ lý AI Mỹ Lan Connect"
            draggable={false}
            className={cn(
              'pointer-events-none size-[72px] select-none object-contain drop-shadow-md transition-transform duration-150 sm:size-[88px]',
              dragging ? 'scale-110 drop-shadow-xl' : open ? 'scale-95' : 'group-hover:scale-110',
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
