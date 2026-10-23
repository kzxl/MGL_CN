import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { Tabs } from '@/components/ui/Tabs'

const items = [
  { id: 'upcoming', label: 'Sắp tới', content: <p>Sắp tới</p> },
  { id: 'ongoing', label: 'Đang diễn ra', content: <p>Đang diễn ra</p> },
  { id: 'past', label: 'Đã qua', content: <p>Đã qua</p> },
]

describe('Tabs', () => {
  it('click tab gọi onValueChange đúng một lần', async () => {
    const onValueChange = vi.fn()
    render(<Tabs items={items} onValueChange={onValueChange} />)

    await userEvent.click(screen.getByRole('tab', { name: 'Đang diễn ra' }))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange).toHaveBeenCalledWith('ongoing')
    expect(screen.getByRole('tab', { name: 'Đang diễn ra' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  it('keyboard đổi tab gọi onValueChange và chuyển focus', async () => {
    const onValueChange = vi.fn()
    render(<Tabs items={items} onValueChange={onValueChange} />)

    const firstTab = screen.getByRole('tab', { name: 'Sắp tới' })
    firstTab.focus()
    await userEvent.keyboard('{ArrowRight}')

    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange).toHaveBeenCalledWith('ongoing')
    expect(screen.getByRole('tab', { name: 'Đang diễn ra' })).toHaveFocus()

    await userEvent.keyboard('{End}')
    expect(onValueChange).toHaveBeenCalledTimes(2)
    expect(onValueChange).toHaveBeenLastCalledWith('past')

    await userEvent.keyboard('{Home}')
    expect(onValueChange).toHaveBeenCalledTimes(3)
    expect(onValueChange).toHaveBeenLastCalledWith('upcoming')
  })

  it('click lại tab đang active không gọi callback', async () => {
    const onValueChange = vi.fn()
    render(<Tabs items={items} defaultValue="upcoming" onValueChange={onValueChange} />)

    await userEvent.click(screen.getByRole('tab', { name: 'Sắp tới' }))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('ArrowLeft chuyển về tab trước, wrap-around khi ở đầu', async () => {
    const onValueChange = vi.fn()
    render(<Tabs items={items} defaultValue="upcoming" onValueChange={onValueChange} />)

    screen.getByRole('tab', { name: 'Sắp tới' }).focus()
    await userEvent.keyboard('{ArrowLeft}')

    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange).toHaveBeenCalledWith('past')
  })
})
