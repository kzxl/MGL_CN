import { NavLink } from 'react-router-dom'

import { cn } from '@/lib/cn'
import { EMPLOYEE_BOTTOM_NAV, type NavItem } from '@/lib/navigation'

function BottomNavItem({ item }: { item: NavItem }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        cn(
          'flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 px-1 pt-2 text-[11px] font-semibold transition-colors',
          'focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary',
          isActive ? 'text-primary-strong' : 'text-text-muted',
        )
      }
    >
      <Icon aria-hidden="true" className="size-5" />
      <span>{item.label}</span>
    </NavLink>
  )
}

/**
 * Bottom navigation cho shell nhân viên trên mobile.
 * - Ẩn trên desktop (đã có sidebar).
 * - Hỗ trợ safe-area inset (iOS home bar).
 * - NavLink tự gắn aria-current="page" khi active.
 */
export function EmployeeBottomNav() {
  return (
    <nav
      aria-label="Điều hướng chính"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-surface/95 backdrop-blur-lg lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="flex">
        {EMPLOYEE_BOTTOM_NAV.map((item) => (
          <BottomNavItem key={item.to} item={item} />
        ))}
      </div>
    </nav>
  )
}
