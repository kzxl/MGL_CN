import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '@/components/ui/Toast'
import { useToast } from '@/components/ui/toast-context'

/** Probe component: hiển thị nút để bấm toast, kể cả variant/duration */
function ToastProbe() {
  const { toast } = useToast()
  const [count, setCount] = useState(0)
  return (
    <div>
      <button
        type="button"
        onClick={() => {
          const next = count + 1
          setCount(next)
          toast(`Thông báo ${next}`)
        }}
      >
        Tạo thông báo
      </button>
      <button type="button" onClick={() => toast('Thông báo ngắn', { duration: 100 })}>
        Tạo thông báo ngắn
      </button>
    </div>
  )
}

function renderProbe() {
  return (
    <ToastProvider>
      <ToastProbe />
    </ToastProvider>
  )
}

afterEach(() => {
  vi.useRealTimers()
})

describe('Toast', () => {
  it('chỉ hiển thị tối đa 3 toast, toast bị loại không gây lỗi khi timer cũ fire', () => {
    vi.useFakeTimers()
    render(renderProbe())

    const addButton = screen.getByRole('button', { name: 'Tạo thông báo' })
    for (let i = 0; i < 4; i += 1) {
      fireEvent.click(addButton)
    }

    // Chỉ 3 toast cuối hiển thị: 2, 3, 4
    expect(screen.queryByText('Thông báo 1')).not.toBeInTheDocument()
    expect(screen.getByText('Thông báo 2')).toBeInTheDocument()
    expect(screen.getByText('Thông báo 3')).toBeInTheDocument()
    expect(screen.getByText('Thông báo 4')).toBeInTheDocument()

    // Advance vượt duration — timer của toast bị loại đã được clear,
    // không được phép ném lỗi hoặc update state của toast đã biến mất
    act(() => {
      vi.advanceTimersByTime(10_000)
    })

    expect(screen.queryByText('Thông báo 2')).not.toBeInTheDocument()
    expect(screen.queryByText('Thông báo 3')).not.toBeInTheDocument()
    expect(screen.queryByText('Thông báo 4')).not.toBeInTheDocument()
  })

  it('nút đóng xóa đúng toast tương ứng', () => {
    render(renderProbe())

    fireEvent.click(screen.getByRole('button', { name: 'Tạo thông báo' }))
    fireEvent.click(screen.getByRole('button', { name: 'Tạo thông báo' }))

    expect(screen.getByText('Thông báo 1')).toBeInTheDocument()
    expect(screen.getByText('Thông báo 2')).toBeInTheDocument()

    const closeButtons = screen.getAllByRole('button', { name: 'Đóng thông báo' })
    // Đóng toast thứ 2 (toast hiển thị cuối)
    fireEvent.click(closeButtons[closeButtons.length - 1])

    expect(screen.getByText('Thông báo 1')).toBeInTheDocument()
    expect(screen.queryByText('Thông báo 2')).not.toBeInTheDocument()

    // Đóng toast còn lại
    fireEvent.click(screen.getByRole('button', { name: 'Đóng thông báo' }))
    expect(screen.queryByText('Thông báo 1')).not.toBeInTheDocument()
  })

  it('toast variant được hiển thị trong aria-live region', () => {
    render(renderProbe())
    fireEvent.click(screen.getByRole('button', { name: 'Tạo thông báo' }))

    const liveRegion = document.querySelector('[aria-live="polite"]')
    expect(liveRegion).not.toBeNull()
    expect(liveRegion?.textContent).toContain('Thông báo 1')
  })
})
