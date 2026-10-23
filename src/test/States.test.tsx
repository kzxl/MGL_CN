import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'

describe('EmptyState', () => {
  it('render tiêu đề, mô tả và action', async () => {
    const onAction = vi.fn()
    render(
      <EmptyState
        title="Chưa có sự kiện nào"
        description="Hãy khám phá sự kiện sắp diễn ra."
        action={<button onClick={onAction}>Khám phá sự kiện</button>}
      />,
    )

    expect(screen.getByRole('heading', { name: 'Chưa có sự kiện nào' })).toBeInTheDocument()
    expect(screen.getByText('Hãy khám phá sự kiện sắp diễn ra.')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Khám phá sự kiện' }))
    expect(onAction).toHaveBeenCalledTimes(1)
  })
})

describe('ErrorState', () => {
  it('render và gọi onRetry khi bấm thử lại', async () => {
    const onRetry = vi.fn()
    render(<ErrorState onRetry={onRetry} />)

    const alert = screen.getByRole('alert')
    expect(alert).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Đã xảy ra lỗi' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
