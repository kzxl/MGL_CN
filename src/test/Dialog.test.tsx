import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/Dialog'
import { renderWithProviders } from '@/test/utils'

describe('Dialog', () => {
  it('mở khi bấm trigger và đóng bằng Escape', async () => {
    renderWithProviders(
      <Dialog>
        <DialogTrigger asChild>
          <Button>Mở dialog</Button>
        </DialogTrigger>
        <DialogContent title="Xác nhận đăng ký" description="Bạn có chắc chắn không?">
          <p>Nội dung dialog</p>
        </DialogContent>
      </Dialog>,
    )

    const title = () => screen.queryByRole('heading', { name: 'Xác nhận đăng ký' })

    // Chưa mở
    expect(title()).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Mở dialog' }))
    expect(title()).toBeInTheDocument()

    await userEvent.keyboard('{Escape}')
    expect(title()).not.toBeInTheDocument()
  })
})
