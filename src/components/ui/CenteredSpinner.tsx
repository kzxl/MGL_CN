import { Spinner } from '@/components/ui/Spinner'

/** Loading toàn màn hình dùng cho route guard đang khôi phục phiên. */
export function CenteredSpinner({ label = 'Đang tải phiên đăng nhập…' }: { label?: string }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background">
      <Spinner size="lg" label={label} />
    </div>
  )
}
