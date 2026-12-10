import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, CheckCircle2, GripVertical, ListTree, RotateCcw, Save } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { cn } from '@/lib/cn'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Switch } from '@/components/ui/Switch'
import { useToast } from '@/components/ui/toast-context'
import {
  DEFAULT_NAVIGATION_CONFIG,
  navigationKeys,
  saveNavigationConfig,
  useNavigationConfig,
  type NavigationConfigItem,
} from '@/features/navigation/navigation-config'
import { EMPLOYEE_SIDEBAR_NAV, type NavItem } from '@/lib/navigation'

const NAV_BY_KEY = new Map<string, NavItem & { key: string }>(
  EMPLOYEE_SIDEBAR_NAV.filter((item): item is NavItem & { key: string } => Boolean(item.key)).map(
    (item) => [item.key, item],
  ),
)

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Quản trị viên',
  HR: 'Nhân sự (HR)',
  MHC_MANAGER: 'Quản lý MHC',
  CLUB_LEADER: 'Trưởng CLB',
  EMPLOYEE: 'Nhân viên',
}

export function AdminNavigationPage() {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const query = useNavigationConfig()
  const [draft, setDraft] = useState<NavigationConfigItem[] | null>(null)
  const items = draft ?? query.data ?? DEFAULT_NAVIGATION_CONFIG
  const [draggingKey, setDraggingKey] = useState<string | null>(null)
  const [dragOverKey, setDragOverKey] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  const hasChanges = useMemo(() => {
    if (draft === null) return false
    const current = query.data ?? DEFAULT_NAVIGATION_CONFIG
    return JSON.stringify(draft) !== JSON.stringify(current)
  }, [draft, query.data])

  const visibleCount = useMemo(() => items.filter((item) => item.visible).length, [items])

  function move(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= items.length) return
    setSaved(false)
    setDraft((current) => {
      const next = [...(current ?? items)]
      const currentItem = next[index]
      const targetItem = next[target]
      if (!currentItem || !targetItem) return current
      next[index] = targetItem
      next[target] = currentItem
      return next
    })
  }

  function reorderByKey(fromKey: string, toKey: string) {
    if (fromKey === toKey) return
    setSaved(false)
    setDraft((current) => {
      const next = [...(current ?? items)]
      const fromIndex = next.findIndex((i) => i.key === fromKey)
      const toIndex = next.findIndex((i) => i.key === toKey)
      if (fromIndex === -1 || toIndex === -1) return current
      const [moved] = next.splice(fromIndex, 1)
      if (!moved) return current
      next.splice(toIndex, 0, moved)
      return next
    })
  }

  function toggle(key: string, visible: boolean) {
    setSaved(false)
    setDraft((current) =>
      (current ?? items).map((item) => (item.key === key ? { ...item, visible } : item)),
    )
  }

  function handleResetDefault() {
    if (window.confirm('Khôi phục danh mục về bản nháp mặc định ban đầu? (Lưu ý: Bạn cần bấm "Lưu thay đổi" sau đó để áp dụng chính thức lên hệ thống).')) {
      setDraft(DEFAULT_NAVIGATION_CONFIG)
      setSaved(false)
      toast('Đã đưa danh mục về bản nháp mặc định. Vui lòng bấm "Lưu thay đổi" để áp dụng chính thức.', { variant: 'info' })
    }
  }

  async function save() {
    setSaving(true)
    setError('')
    setSaved(false)
    try {
      const next = await saveNavigationConfig(items)
      setDraft(next)
      await queryClient.invalidateQueries({ queryKey: navigationKeys.config() })
      setSaved(true)
      toast('Đã lưu cấu hình danh mục thành công.', { variant: 'success' })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Không lưu được cấu hình danh mục.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="primary">
              <ListTree aria-hidden="true" className="mr-1 size-3.5" /> Điều hướng giao diện
            </Badge>
            {hasChanges ? (
              <Badge variant="warning">Có thay đổi chưa lưu</Badge>
            ) : (
              <Badge variant="success">Đã lưu tất cả thay đổi</Badge>
            )}
          </div>
          <h1 className="mt-3 text-3xl font-bold text-navy">Quản lý danh mục</h1>
          <p className="mt-2 max-w-3xl text-sm text-text-muted">
            Ẩn, hiện và sắp xếp các mục trong sidebar nhân viên. Thay đổi chỉ ảnh hưởng đến menu,
            không thay đổi quyền truy cập trực tiếp vào route.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            iconLeft={<RotateCcw aria-hidden="true" className="size-4" />}
            onClick={handleResetDefault}
            title="Đưa cấu hình về bản nháp mặc định ban đầu — cần bấm 'Lưu thay đổi' để áp dụng"
          >
            Khôi phục mặc định (Chờ lưu)
          </Button>
          <Button
            loading={saving}
            iconLeft={<Save aria-hidden="true" className="size-4" />}
            onClick={() => void save()}
            disabled={!hasChanges && !saved}
          >
            Lưu thay đổi
          </Button>
        </div>
      </header>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
          <div>
            <h2 className="font-heading text-lg font-bold text-navy">Danh mục sidebar nhân viên</h2>
            <p className="mt-1 text-sm text-text-muted">
            Đang hiển thị {visibleCount}/{items.length} mục · Kéo thả biểu tượng <span className="font-semibold text-navy">⋮⋮</span> hoặc bấm mũi tên để đổi thứ tự.
          </p>
          </div>
          <Badge variant="neutral">Nhân sự / Quản trị viên</Badge>
        </div>

        <div className="mt-3 divide-y divide-border">
          {items.map((item, index) => {
            const definition = NAV_BY_KEY.get(item.key)
            if (!definition) return null
            const Icon = definition.icon
            const isDragging = draggingKey === item.key
            const isDragOver = dragOverKey === item.key && draggingKey !== item.key
            return (
              <div
                key={item.key}
                draggable
                onDragStart={(e) => {
                  setDraggingKey(item.key)
                  e.dataTransfer.effectAllowed = 'move'
                  e.dataTransfer.setData('text/plain', item.key)
                }}
                onDragOver={(e) => {
                  e.preventDefault()
                  e.dataTransfer.dropEffect = 'move'
                  if (dragOverKey !== item.key) setDragOverKey(item.key)
                }}
                onDragLeave={() => {
                  if (dragOverKey === item.key) setDragOverKey(null)
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  const fromKey = draggingKey || e.dataTransfer.getData('text/plain')
                  if (fromKey) reorderByKey(fromKey, item.key)
                  setDraggingKey(null)
                  setDragOverKey(null)
                }}
                onDragEnd={() => {
                  setDraggingKey(null)
                  setDragOverKey(null)
                }}
                className={cn(
                  'flex flex-wrap items-center gap-3 rounded-lg px-2 py-3 transition-colors sm:flex-nowrap',
                  isDragging && 'bg-background/80 opacity-50',
                  isDragOver && 'bg-primary/5 ring-2 ring-primary/40',
                )}
              >
                <span
                  title="Kéo thả để thay đổi thứ tự"
                  className="inline-flex size-8 shrink-0 cursor-grab items-center justify-center rounded-md text-text-muted hover:bg-background hover:text-navy active:cursor-grabbing"
                >
                  <GripVertical aria-hidden="true" className="size-4" />
                </span>
                <span className="w-5 shrink-0 text-center text-xs font-bold text-text-muted">
                  {index + 1}
                </span>
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-background text-primary">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-navy">{definition.label}</p>
                    {definition.roles && (
                      <Badge variant="info">
                        {definition.roles.map((r) => ROLE_LABELS[r] ?? r).join(' / ')}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-text-muted">{definition.to}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Di chuyển ${definition.label} lên`}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                    className="inline-flex size-9 items-center justify-center rounded-sm text-text-muted hover:bg-background hover:text-navy disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ArrowUp aria-hidden="true" className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Di chuyển ${definition.label} xuống`}
                    disabled={index === items.length - 1}
                    onClick={() => move(index, 1)}
                    className="inline-flex size-9 items-center justify-center rounded-sm text-text-muted hover:bg-background hover:text-navy disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ArrowDown aria-hidden="true" className="size-4" />
                  </button>
                  <Switch
                    label={`Hiển thị ${definition.label}`}
                    hideLabel
                    checked={item.visible}
                    onCheckedChange={(visible) => toggle(item.key, visible)}
                  />
                </div>
              </div>
            )
          })}
        </div>

        {error && (
          <p role="alert" className="mt-4 text-sm font-semibold text-error">
            {error}
          </p>
        )}
        {saved && (
          <p role="status" className="mt-4 flex items-center gap-2 text-sm font-semibold text-teal">
            <CheckCircle2 aria-hidden="true" className="size-5" />
            Đã lưu cấu hình danh mục
          </p>
        )}
      </Card>
    </div>
  )
}
