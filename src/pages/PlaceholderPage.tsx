import { Construction } from 'lucide-react'

import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { useAuth } from '@/features/auth/AuthContext'

export type PlaceholderLayout = 'employee' | 'admin' | 'auth'

export interface PlaceholderPageProps {
  /** Tên màn hình hiển thị làm h1 */
  title: string
  /** Loại layout mà màn hình sẽ dùng */
  layout: PlaceholderLayout
  /** Mô tả ngắn nội dung màn hình (tùy chọn) */
  description?: string
}

const LAYOUT_LABELS: Record<PlaceholderLayout, string> = {
  employee: 'Employee shell',
  admin: 'Admin shell',
  auth: 'Công khai (không shell)',
}

/**
 * Trang nội bộ hiển thị cho route chưa triển khai.
 * Chỉ có nội dung tối thiểu — không cài logic nghiệp vụ.
 */
export function PlaceholderPage({ title, layout, description }: PlaceholderPageProps) {
  const { user } = useAuth()

  return (
    <div className="flex flex-col items-start gap-4">
      <h1 className="font-heading text-2xl font-bold text-navy md:text-3xl">{title}</h1>
      <Card className="w-full max-w-2xl">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="info">Layout: {LAYOUT_LABELS[layout]}</Badge>
          <Badge variant="warning" icon={<Construction aria-hidden="true" className="size-3.5" />}>
            Sẽ triển khai ở milestone sau
          </Badge>
        </div>
        {user && (
          <p className="mt-3 text-sm font-medium text-text">
            Xin chào, {user.fullName} — màn hình này sẽ sớm ra mắt.
          </p>
        )}
        <p className="mt-4 text-sm text-text-muted">
          {description ?? `Màn hình "${title}" nằm trong phạm vi Milestone 2 trở đi.`}
        </p>
      </Card>
    </div>
  )
}
