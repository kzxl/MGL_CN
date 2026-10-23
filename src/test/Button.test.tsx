import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { Button } from '@/components/ui/Button'

describe('Button', () => {
  it('gọi onClick khi được bấm', async () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Đăng ký</Button>)
    await userEvent.click(screen.getByRole('button', { name: 'Đăng ký' }))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('vô hiệu hóa khi disabled', async () => {
    const onClick = vi.fn()
    render(
      <Button disabled onClick={onClick}>
        Hủy vé
      </Button>,
    )
    const button = screen.getByRole('button', { name: 'Hủy vé' })
    expect(button).toBeDisabled()
    await userEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('loading vừa hiển thị aria-busy vừa chặn click', async () => {
    const onClick = vi.fn()
    render(
      <Button loading onClick={onClick}>
        Đang xử lý
      </Button>,
    )
    const button = screen.getByRole('button', { name: 'Đang xử lý' })
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(button).toBeDisabled()
    await userEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })
})
