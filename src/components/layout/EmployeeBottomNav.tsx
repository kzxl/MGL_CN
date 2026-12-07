import { NavLink } from 'react-router-dom'

import { useEmployeeBottomItems } from '@/features/navigation/navigation-config'
import { cn } from '@/lib/cn'
import type { NavItem } from '@/lib/navigation'

function BottomNavItem({ item }: { item: NavItem }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        cn(
          'flex min-h-[3.25rem] flex-1 flex-col items-center justify-center gap-1 px-1 py-1 text-[11px] font-semibold leading-tight transition-colors select-none',
          'focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary',
          isActive ? 'text-primary-strong font-bold' : 'text-text-muted hover:text-text',
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon aria-hidden="true" className={cn('size-5 shrink-0 transition-transform', isActive && 'scale-105')} />
          <span className="truncate max-w-full text-center">{item.label}</span>
        </>
      )}
    </NavLink>
  )
}

/**
 * Bottom navigation cho shell nhân viên trên mobile.
 * - Ẩn trên desktop (đã có sidebar).
 * - Hỗ trợ safe-area inset (iOS home bar / Android gesture bar).
 * - Tối ưu padding đáy (tối thiểu 10px) chống tràn/chèn trên mọi thiết bị.
 * - NavLink tự gắn aria-current="page" khi active.
 */
export function EmployeeBottomNav() {
  const items = useEmployeeBottomItems()
  return (
    <nav
      aria-label="Điều hướng chính"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border/80 bg-surface/95 shadow-lg backdrop-blur-lg lg:hidden"
      style={{ paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="flex items-center">
        {items.map((item) => (
          <BottomNavItem key={item.to} item={item} />
        ))}
      </div>
    </nav>
  )
}
