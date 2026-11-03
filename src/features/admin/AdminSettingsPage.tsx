import { CheckCircle2, Settings2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Switch } from '@/components/ui/Switch'
import { loadAdminSettings, saveAdminSettings } from './admin-storage'
import { getApiSettings, saveApiSettings } from './admin-api-service'
import { isApiMode } from '@/lib/api-client'

export function AdminSettingsPage() {
  const [settings, setSettings] = useState(loadAdminSettings)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!isApiMode()) return
    getApiSettings()
      .then(setSettings)
      .catch((caught: unknown) => {
        setError(caught instanceof Error ? caught.message : 'Không tải được cấu hình từ máy chủ.')
      })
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
                defaultValue="Mỹ Lan Connect"
                disabled
                hint="Chưa hỗ trợ lưu trên máy chủ"
              />
              <Input
                label="Email hỗ trợ"
                type="email"
                defaultValue="vanhoa@mylan.vn"
                disabled
                hint="Chưa hỗ trợ lưu trên máy chủ"
              />
              <Input
                label="Số máy lẻ hỗ trợ"
                defaultValue="8888"
                disabled
                hint="Chưa hỗ trợ lưu trên máy chủ"
              />
              <Input label="Múi giờ" defaultValue="GMT+7 · Asia/Ho_Chi_Minh" disabled />
            </div>
          </Card>
        </div>
        <aside>
          <Card className="sticky top-24">
            <h2 className="font-bold text-navy">Lưu cấu hình</h2>
            <p className="mt-2 text-sm text-text-muted">
              Các thay đổi chỉ áp dụng cho môi trường mô phỏng hiện tại.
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
