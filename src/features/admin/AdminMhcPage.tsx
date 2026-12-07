import { useMemo, useState } from 'react'
import { CheckCircle2, HeartPulse, KeyRound, Lock, Shield, ShieldCheck, UserCheck } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { Tabs } from '@/components/ui/Tabs'
import { useAuth } from '@/features/auth/AuthContext'
import { useClubs } from '@/features/clubs/club-query'
import type { MhcEligibleClub } from '@/features/mhc/mhc-types'
import { MhcAbsencesTab } from './mhc/MhcAbsencesTab'
import { MhcMeetingsTab } from './mhc/MhcMeetingsTab'
import { MhcMembersTab } from './mhc/MhcMembersTab'
import { MhcSessionsTab } from './mhc/MhcSessionsTab'
import { MhcStatsTab } from './mhc/MhcStatsTab'
import { MhcTrainingLogsTab } from './mhc/MhcTrainingLogsTab'

export function AdminMhcPage() {
  const { user } = useAuth()
  const [accessModalOpen, setAccessModalOpen] = useState(false)
  const canViewSensitive = user?.roles.includes('MHC_MANAGER') ?? false
  const clubsQuery = useClubs({ q: '', category: '', joinedOnly: false })
  const eligibleClubs = useMemo<MhcEligibleClub[]>(() => {
    return (clubsQuery.data ?? []).map((club) => ({
      id: club.id,
      name: club.name,
      category: club.category,
      description: club.description,
      memberCount: club.memberCount,
    }))
  }, [clubsQuery.data])

  return (
    <div className="space-y-5">
      <header className="flex flex-col justify-between gap-4 xl:flex-row xl:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary">
              <HeartPulse aria-hidden="true" className="mr-1 size-3.5" /> Hội MHC
            </Badge>
            <Badge variant="info">Sức khỏe & rèn luyện</Badge>
            {!canViewSensitive && (
              <Badge variant="neutral">
                <Lock aria-hidden="true" className="mr-1 size-3" /> Dữ liệu sức khỏe bị ẩn
              </Badge>
            )}
          </div>
          <h1 className="mt-3 text-3xl font-bold text-navy">Hội MHC</h1>
          <p className="mt-2 max-w-3xl text-sm text-text-muted">
            Quản lý hội viên cần tăng cường vận động sau khám sàng lọc, phân CLB rèn luyện, theo dõi
            lịch tập và điểm danh. Dữ liệu sức khỏe chi tiết chỉ hiển thị với quản lý MHC.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/mhc"
            className="inline-flex min-h-11 items-center rounded-lg border border-border bg-surface px-4 text-sm font-bold text-navy hover:bg-surface-elevated transition-colors"
          >
            Xem giao diện hội viên
          </Link>
          <button
            type="button"
            onClick={() => setAccessModalOpen(true)}
            className="cursor-pointer inline-flex min-h-11 items-center gap-2 rounded-lg bg-teal/10 px-4 text-sm font-bold text-teal hover:bg-teal/20 transition-colors border border-teal/20"
          >
            <ShieldCheck aria-hidden="true" className="size-4" /> Kiểm soát truy cập
          </button>
        </div>
      </header>

      <Tabs
        ariaLabel="Khu vực quản lý Hội MHC"
        items={[
          {
            id: 'members',
            label: 'Danh sách MHC',
            content: (
              <MhcMembersTab canViewSensitive={canViewSensitive} eligibleClubs={eligibleClubs} />
            ),
          },
          {
            id: 'absences',
            label: 'Vắng họp MHC',
            content: <MhcAbsencesTab canViewSensitive={canViewSensitive} />,
          },
          {
            id: 'meetings',
            label: 'Họp Hội MHC',
            content: <MhcMeetingsTab />,
          },
          {
            id: 'sessions',
            label: 'Lịch rèn luyện Sức khỏe',
            content: <MhcSessionsTab />,
          },
          {
            id: 'training-logs',
            label: 'Tập ngoài CLB',
            content: <MhcTrainingLogsTab />,
          },
          {
            id: 'stats',
            label: 'Biểu đồ thống kê',
            content: <MhcStatsTab canViewSensitive={canViewSensitive} />,
          },
        ]}
      />

      {/* Modal Kiểm soát truy cập & Ma trận phân quyền Hội MHC */}
      <Dialog open={accessModalOpen} onOpenChange={setAccessModalOpen}>
        <DialogContent
          title="Kiểm soát truy cập & Phân quyền Hội MHC"
          description="Chính sách bảo vệ dữ liệu sức khỏe và phân quyền thao tác theo quy định của Mỹ Lan Group."
          className="max-w-2xl max-h-[85vh] overflow-y-auto"
        >
          <div className="space-y-4 pt-2">
            <div className="rounded-lg border border-teal/30 bg-teal/5 p-4 text-xs text-teal-900 space-y-2">
              <div className="flex items-center gap-2 font-bold text-teal">
                <Shield className="size-4" />
                Nguyên tắc bảo vệ dữ liệu y tế cá nhân
              </div>
              <p className="text-text-muted">
                Dữ liệu khám sàng lọc, chỉ số BMI, huyết áp và lý do tăng cường vận động là thông tin y tế nhạy cảm. Hệ thống phân tách quyền truy cập nghiêm ngặt để đảm bảo quyền riêng tư của từng nhân viên.
              </p>
            </div>

            <div className="space-y-3">
              <h3 className="font-bold text-navy text-sm flex items-center gap-1.5">
                <KeyRound className="size-4 text-primary" /> Ma trận quyền hạn theo vai trò
              </h3>

              <div className="rounded-lg border border-border bg-surface p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-navy flex items-center gap-1">
                    <UserCheck className="size-3.5 text-teal" /> Quản lý MHC (MHC_MANAGER)
                  </span>
                  <Badge variant="success">Toàn quyền dữ liệu sức khỏe</Badge>
                </div>
                <p className="text-text-muted">
                  Được xem lý do sàng lọc, mức độ rủi ro (Cao/Trung bình/Thấp), điều chỉnh hồ sơ y tế, chỉ định CLB rèn luyện và xuất báo cáo CSV chi tiết.
                </p>
              </div>

              <div className="rounded-lg border border-border bg-surface p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-navy flex items-center gap-1">
                    <ShieldCheck className="size-3.5 text-primary" /> Nhân sự (HR) &amp; Quản trị viên (ADMIN)
                  </span>
                  <Badge variant="info">Quản trị vận hành</Badge>
                </div>
                <p className="text-text-muted">
                  Được quản lý danh sách hội viên, điều phối phân bổ CLB, xem lịch sinh hoạt và điểm danh tổng hợp. Các chỉ số y tế chi tiết được tự động che để bảo mật.
                </p>
              </div>

              <div className="rounded-lg border border-border bg-surface p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-navy flex items-center gap-1">
                    <CheckCircle2 className="size-3.5 text-blue-500" /> Trưởng CLB (CLUB_LEADER)
                  </span>
                  <Badge variant="neutral">Điểm danh &amp; Sinh hoạt</Badge>
                </div>
                <p className="text-text-muted">
                  Tạo ca rèn luyện của CLB mình phụ trách, điểm danh hội viên tham gia và ghi nhận kết quả sinh hoạt định kỳ.
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-border/80 bg-background p-3 text-xs space-y-1">
              <div className="font-semibold text-navy">Tình trạng tài khoản hiện tại:</div>
              <div className="flex items-center gap-2 text-text">
                <span>Tài khoản: <strong>{user?.fullName} ({user?.employeeId})</strong></span>
                <span>•</span>
                <span>Vai trò: <strong className="text-teal">{user?.roles.join(', ')}</strong></span>
                <span>•</span>
                <span>Quyền xem y tế: <strong>{canViewSensitive ? 'ĐÃ ĐƯỢC CẤP QUYỀN' : 'CHẾ ĐỘ ẨN (BẢO VỆ)'}</strong></span>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-border">
              <Button onClick={() => setAccessModalOpen(false)}>Đóng</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
