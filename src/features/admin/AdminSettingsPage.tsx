import { CheckCircle2, History, Settings2, User } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Switch } from '@/components/ui/Switch'
import { loadAdminSettings, saveAdminSettings } from './admin-storage'
import { getApiSettings, saveApiSettings } from './admin-api-service'
import { apiRequest, isApiMode } from '@/lib/api-client'
import { formatShortDate } from '@/features/events/event-format'
import { formatAuditEntry, type AuditLogItem } from './admin-audit-format'

export function AdminSettingsPage() {
  const [settings, setSettings] = useState(loadAdminSettings)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([])

  useEffect(() => {
    if (!isApiMode()) return
    getApiSettings()
      .then(setSettings)
      .catch((caught: unknown) => {
        setError(caught instanceof Error ? caught.message : 'Không tải được cấu hình từ máy chủ.')
      })

    apiRequest<{ data: AuditLogItem[] }>('/admin/audit-logs')
      .then((res) => setAuditLogs(res.data))
      .catch(() => {})
  }, [])
  const toggle = (key: keyof typeof settings) => (value: boolean) => {
    setSaved(false)
    setError('')
    setSettings((current) => ({ ...current, [key]: value }))
  }
  async function save() {
    setError('')
    setSaved(false)
    if (!isApiMode()) {
      saveAdminSettings(settings)
      setSaved(true)
      return
    }
    setSaving(true)
    try {
      await saveApiSettings(settings)
      setSaved(true)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Không lưu được cấu hình.')
    } finally {
      setSaving(false)
    }
  }
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-3xl font-bold text-navy">Cài đặt hệ thống</h1>
        <p className="mt-2 text-sm text-text-muted">
          Thiết lập quy trình duyệt, thông báo và vận hành sự kiện.
        </p>
      </header>
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <Card>
            <h2 className="flex items-center gap-2 text-xl font-bold text-navy">
              <Settings2 className="text-primary" />
              Thông báo quản trị
            </h2>
            <div className="mt-6 space-y-5">
              <Switch
                label="Gửi email khi có yêu cầu mới"
                checked={settings.emailNotifications}
                onCheckedChange={toggle('emailNotifications')}
              />
              <Switch
                label="Gửi bản tổng hợp phê duyệt mỗi ngày"
                checked={settings.approvalDigest}
                onCheckedChange={toggle('approvalDigest')}
              />
            </div>
          </Card>
          <Card>
            <h2 className="text-xl font-bold text-navy">Quy trình vận hành</h2>
            <div className="mt-6 space-y-5">
              <Switch
                label="Tự động mở check-in trước sự kiện 30 phút"
                checked={settings.automaticCheckin}
                onCheckedChange={toggle('automaticCheckin')}
              />
            </div>
          </Card>
          <Card>
            <h2 className="text-xl font-bold text-navy">Thông tin đơn vị</h2>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <Input
                label="Tên cổng nội bộ"
                value={settings.portalName ?? 'Mỹ Lan Connect'}
                onChange={(e) => {
                  setSaved(false)
                  setSettings((current) => ({ ...current, portalName: e.target.value }))
                }}
              />
              <Input
                label="Email hỗ trợ"
                type="email"
                value={settings.supportEmail ?? 'vanhoa@mylan.vn'}
                onChange={(e) => {
                  setSaved(false)
                  setSettings((current) => ({ ...current, supportEmail: e.target.value }))
                }}
              />
              <Input
                label="Số nội bộ Helpdesk (8888)"
                value={settings.helpdeskPhone ?? '8888'}
                onChange={(e) => {
                  setSaved(false)
                  setSettings((current) => ({ ...current, helpdeskPhone: e.target.value }))
                }}
              />
              <Input
                label="Múi giờ"
                value={settings.timezone ?? 'GMT+7 · Asia/Ho_Chi_Minh'}
                onChange={(e) => {
                  setSaved(false)
                  setSettings((current) => ({ ...current, timezone: e.target.value }))
                }}
              />
            </div>
          </Card>

          {/* Nhật ký hoạt động quản trị (Audit Logs) */}
          <Card>
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="flex items-center gap-2 text-xl font-bold text-navy">
                <History className="size-5 text-primary" />
                Nhật ký hoạt động quản trị gần đây
              </h2>
              <Badge variant="neutral">{auditLogs.length} bản ghi</Badge>
            </div>
            <div className="mt-4 space-y-3 max-h-72 overflow-y-auto pr-1">
              {auditLogs.length === 0 ? (
                <p className="py-6 text-center text-sm text-text-muted">
                  Chưa có thao tác quản trị nào được ghi nhận.
                </p>
              ) : (
                auditLogs.map((log) => {
                  const { actionLabel, detailText } = formatAuditEntry(log)
                  return (
                    <div
                      key={log.id}
                      className="rounded-lg border border-border/60 bg-surface p-3 text-xs space-y-1.5 hover:bg-surface-elevated transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-navy flex items-center gap-1.5">
                          <User className="size-3.5 text-text-muted" />
                          {log.actor_name ? `${log.actor_name} (${log.actor_employee_id || ''})` : log.actor_id}
                        </span>
                        <span className="text-text-muted">{formatShortDate(log.created_at)}</span>
                      </div>
                      <p className="text-text font-medium">{detailText}</p>
                      <div className="flex items-center gap-2 pt-0.5">
                        <Badge variant="info">{actionLabel}</Badge>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </Card>
        </div>
        <aside>
          <Card className="sticky top-24">
            <h2 className="font-bold text-navy">Lưu cấu hình</h2>
            <p className="mt-2 text-sm text-text-muted">
              Các thay đổi sẽ được lưu trực tiếp vào máy chủ và áp dụng cho toàn hệ thống.
            </p>
            <Button fullWidth className="mt-5" loading={saving} onClick={() => void save()}>
              Lưu thay đổi
            </Button>
            {error && (
              <p role="alert" className="mt-4 text-sm font-semibold text-error">
                {error}
              </p>
            )}
            {saved && (
              <p
                role="status"
                className="mt-4 flex items-center gap-2 text-sm font-semibold text-teal"
              >
                <CheckCircle2 className="size-5" />
                Đã lưu cấu hình
              </p>
            )}
          </Card>
        </aside>
      </div>
    </div>
  )
}
