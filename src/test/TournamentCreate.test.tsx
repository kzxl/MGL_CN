import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import { renderWithProviders } from '@/test/utils'

afterEach(() => clearSession())

async function openCreatePage(route: string) {
  renderWithProviders(<AppRoutes />, { route, authed: 'admin' })
  await screen.findByRole('heading', { level: 1, name: 'Tạo giải đấu mới' })
}

describe('Tạo giải đấu — thể thức theo loại hình', () => {
  it('Hội thao có đủ 4 thể thức và mặc định vòng tròn', async () => {
    await openCreatePage('/tournaments/new')

    const format = screen.getByLabelText('Thể thức')
    expect(format).toHaveValue('ROUND_ROBIN')
    expect(
      within(format)
        .getAllByRole('option')
        .map((option) => option.getAttribute('value')),
    ).toEqual(['ROUND_ROBIN', 'KNOCKOUT', 'GROUP_KNOCKOUT', 'SWISS'])
  })

  it('Trò chơi nhân gian mặc định loại trực tiếp, vẫn cho vòng tròn', async () => {
    await openCreatePage('/tournaments/new?kind=FOLK_GAMES')

    expect(screen.getByLabelText('Loại hình tổ chức')).toHaveValue('FOLK_GAMES')
    expect(screen.getByRole('heading', { level: 2, name: 'Các trò chơi' })).toBeInTheDocument()

    const format = screen.getByLabelText('Thể thức')
    expect(format).toHaveValue('KNOCKOUT')
    expect(
      within(format)
        .getAllByRole('option')
        .map((option) => option.getAttribute('value')),
    ).toEqual(['KNOCKOUT', 'ROUND_ROBIN'])
  })

  it('đổi từ Hội thao sang Trò chơi nhân gian tự cập nhật thể thức chưa chọn', async () => {
    const user = userEvent.setup()
    await openCreatePage('/tournaments/new')

    await user.selectOptions(screen.getByLabelText('Loại hình tổ chức'), 'FOLK_GAMES')

    expect(screen.getByRole('heading', { level: 2, name: 'Các trò chơi' })).toBeInTheDocument()
    expect(screen.getByLabelText('Thể thức')).toHaveValue('KNOCKOUT')
  })
})
