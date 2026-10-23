import { CalendarX2, Clock, Ticket, XCircle } from 'lucide-react'
import { Link } from 'react-router-dom'

import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { Tabs } from '@/components/ui/Tabs'
import type { TabItem } from '@/components/ui/Tabs'
import { useAuth } from '@/features/auth/AuthContext'
import { useAllEvents } from '@/features/events/event-query'
import { useMyRegistrations } from '@/features/events/registration/registration-query'
import { TicketCard } from '@/features/tickets/TicketCard'
import { groupTickets, joinTickets, type TicketGroup } from '@/features/tickets/ticket-utils'
import { cn } from '@/lib/cn'

const linkClasses = cn(
  'inline-flex h-11 items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-strong',
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
)

const EMPTY_CONTENT: Record<
  TicketGroup,
  { title: string; description: string; icon: React.ReactNode }
> = {
  upcoming: {
    title: 'Chưa có vé sự kiện sắp tới',
    description: 'Khám phá các sự kiện nội bộ sắp diễn ra và đăng ký để nhận vé điện tử của bạn.',
    icon: <Ticket className="size-10" />,
  },
  waitlist: {
    title: 'Không có vé nào trong danh sách chờ',
    description: 'Nếu sự kiện bạn quan tâm đã đầy, hãy vào danh sách chờ để giữ chỗ may mắn.',
    icon: <Clock className="size-10" />,
  },
  past: {
    title: 'Chưa có sự kiện đã qua',
    description: 'Các sự kiện bạn đã tham gia sẽ hiển thị tại đây sau khi kết thúc.',
    icon: <CalendarX2 className="size-10" />,
  },
  cancelled: {
    title: 'Không có vé đã hủy',
    description: 'Các vé bạn đã hủy sẽ được lưu tại đây để bạn tra cứu.',
    icon: <XCircle className="size-10" />,
  },
}

function TicketsSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-3">
      <span className="sr-only">Đang tải vé của tôi…</span>
      <Skeleton variant="block" className="h-24 w-full" />
      <Skeleton variant="block" className="h-24 w-full" />
      <Skeleton variant="block" className="h-24 w-full" />
    </div>
  )
}

/** Trang Vé của tôi (/my-tickets) — dữ liệu chỉ của employee hiện tại. */
export function MyTicketsPage() {
  const { user } = useAuth()
  const registrationsQuery = useMyRegistrations(user?.employeeId)
  const eventsQuery = useAllEvents()

  const isLoading = registrationsQuery.isPending || eventsQuery.isPending
  const isError = registrationsQuery.isError || eventsQuery.isError

  const tickets = joinTickets(registrationsQuery.data ?? [], eventsQuery.data ?? [])

  const makeGroupContent = (group: TicketGroup): React.ReactNode => {
    const groupItems = groupTickets(tickets, group)
    if (groupItems.length === 0) {
      const empty = EMPTY_CONTENT[group]
      return (
        <EmptyState
          icon={empty.icon}
          title={empty.title}
          description={empty.description}
          action={
            <Link to="/events" className={linkClasses}>
              Khám phá sự kiện
            </Link>
          }
        />
      )
    }
    return (
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {groupItems.map((ticket) => (
          <TicketCard key={ticket.registration.id} ticket={ticket} />
        ))}
      </div>
    )
  }

  const count = (group: TicketGroup): number => groupTickets(tickets, group).length
  const tabLabel = (label: string, group: TicketGroup): string =>
    count(group) > 0 ? `${label} (${count(group)})` : label

  const items: TabItem[] = [
    {
      id: 'upcoming',
      label: tabLabel('Sắp diễn ra', 'upcoming'),
      content: makeGroupContent('upcoming'),
    },
    {
      id: 'waitlist',
      label: tabLabel('Danh sách chờ', 'waitlist'),
      content: makeGroupContent('waitlist'),
    },
    { id: 'past', label: tabLabel('Đã qua', 'past'), content: makeGroupContent('past') },
    {
      id: 'cancelled',
      label: tabLabel('Đã hủy', 'cancelled'),
      content: makeGroupContent('cancelled'),
    },
  ]

  return (
    <div className="flex flex-col gap-6 pb-8">
      <header className="flex flex-col gap-2">
        <h1 className="font-heading text-2xl font-bold text-navy md:text-3xl">Vé của tôi</h1>
        <p className="max-w-2xl text-sm text-text-muted">
          Toàn bộ vé điện tử bạn đã nhận từ các sự kiện nội bộ Mỹ Lan — dùng mã check-in khi tham dự
          và theo dõi trạng thái danh sách chờ.
        </p>
      </header>

      {isLoading && <TicketsSkeleton />}

      {isError && !isLoading && (
        <ErrorState
          title="Không thể tải danh sách vé"
          description="Đã có lỗi khi tải vé của bạn. Vui lòng thử lại."
          onRetry={() => {
            void registrationsQuery.refetch()
            void eventsQuery.refetch()
          }}
        />
      )}

      {!isLoading && !isError && <Tabs items={items} ariaLabel="Nhóm vé của tôi" />}
    </div>
  )
}
