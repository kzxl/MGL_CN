import { useMemo } from 'react'
import { HeartPulse, Lock, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { Tabs } from '@/components/ui/Tabs'
import { useAuth } from '@/features/auth/AuthContext'
import { useClubs } from '@/features/clubs/club-query'
import type { MhcEligibleClub } from '@/features/mhc/mhc-types'
import { getMockEligibleClubs } from '@/features/mhc/mhc-service'
import { isApiMode } from '@/lib/api-client'
import { MhcAbsencesTab } from './mhc/MhcAbsencesTab'
import { MhcMeetingsTab } from './mhc/MhcMeetingsTab'
import { MhcMembersTab } from './mhc/MhcMembersTab'
import { MhcSessionsTab } from './mhc/MhcSessionsTab'
import { MhcStatsTab } from './mhc/MhcStatsTab'
import { MhcTrainingLogsTab } from './mhc/MhcTrainingLogsTab'

export function AdminMhcPage() {
  const { user } = useAuth()
  const canViewSensitive = user?.roles.includes('MHC_MANAGER') ?? false
  const clubsQuery = useClubs({ q: '', category: '', joinedOnly: false })
  const eligibleClubs = useMemo<MhcEligibleClub[]>(() => {
    if (!isApiMode()) return getMockEligibleClubs()
    return (clubsQuery.data ?? [])
      .filter((club) => club.mhcEligible)
      .map((club) => ({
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
            className="inline-flex min-h-11 items-center rounded-lg border border-border bg-surface px-4 text-sm font-bold text-navy"
          >
            Xem giao diện hội viên
          </Link>
          <span className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-teal/10 px-4 text-sm font-bold text-teal">
            <ShieldCheck aria-hidden="true" className="size-4" /> Kiểm soát truy cập
          </span>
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
    </div>
  )
}
