import { Select } from '@/components/ui/Select'
import type { SelectOption } from '@/components/ui/Select'
import type { EventFilters } from '@/features/events/event-service'
import {
  EVENT_FORMAT_LABELS,
  EVENT_SORT_OPTIONS,
  EVENT_TIME_GROUPS,
  EVENT_TIME_GROUP_LABELS,
} from '@/features/events/event-types'
import { cn } from '@/lib/cn'

const AVAILABILITY_OPTIONS: SelectOption[] = [
  { value: 'AVAILABLE', label: 'Đang mở — Còn chỗ' },
  { value: 'REGISTERED_ME', label: 'Tôi đã đăng ký' },
  { value: 'ALMOST_FULL', label: 'Sắp hết chỗ' },
  { value: 'FULL_WAITLIST', label: 'Mở danh sách chờ' },
  { value: 'REGISTRATION_CLOSED', label: 'Đã đóng đăng ký' },
]

const FORMAT_OPTIONS: SelectOption[] = Object.entries(EVENT_FORMAT_LABELS).map(
  ([value, label]) => ({ value, label }),
)

const TIME_OPTIONS: SelectOption[] = EVENT_TIME_GROUPS.map((group) => ({
  value: group,
  label: EVENT_TIME_GROUP_LABELS[group],
}))

const SORT_OPTIONS: SelectOption[] = EVENT_SORT_OPTIONS.map((option) => ({
  value: option.value,
  label: option.label,
}))

export interface FilterControlsProps {
  filters: EventFilters
  onChange: (patch: Partial<EventFilters>) => void
  locations: string[]
  /** Hiện ô sắp xếp (panel desktop); sheet mobile không cần */
  showSort?: boolean
  className?: string
}

/**
 * Nhóm bộ lọc dùng chung — panel desktop và bottom sheet mobile
 * cùng một component nên không lệch hành vi.
 */
export function FilterControls({
  filters,
  onChange,
  locations,
  showSort = false,
  className,
}: FilterControlsProps) {
  return (
    <div
      className={cn(
        'grid grid-cols-1 gap-3 sm:grid-cols-2',
        showSort && 'lg:grid-cols-5',
        className,
      )}
    >
      <Select
        label="Thời gian"
        value={filters.time}
        onChange={(event) => onChange({ time: event.target.value })}
        placeholder="Tất cả thời gian"
        options={TIME_OPTIONS}
      />
      <Select
        label="Địa điểm"
        value={filters.location}
        onChange={(event) => onChange({ location: event.target.value })}
        placeholder="Tất cả địa điểm"
        options={locations.map((location) => ({ value: location, label: location }))}
      />
      <Select
        label="Tình trạng chỗ"
        value={filters.availability}
        onChange={(event) => onChange({ availability: event.target.value })}
        placeholder="Tất cả trạng thái"
        options={AVAILABILITY_OPTIONS}
      />
      <Select
        label="Hình thức"
        value={filters.format}
        onChange={(event) => onChange({ format: event.target.value })}
        placeholder="Tất cả hình thức"
        options={FORMAT_OPTIONS}
      />
      {showSort && (
        <Select
          label="Sắp xếp theo"
          value={filters.sort}
          onChange={(event) => onChange({ sort: event.target.value })}
          options={SORT_OPTIONS}
        />
      )}
    </div>
  )
}
