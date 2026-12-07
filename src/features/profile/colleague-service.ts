import { apiRequest, isApiMode } from '@/lib/api-client'

export interface Colleague {
  /** Mã nhân viên — dùng làm toEmployeeId khi gửi lời cảm ơn hoặc link hồ sơ. */
  id: string
  employeeId?: string
  name: string
  department: string
  jobTitle: string
  avatarUrl?: string
}

const MOCK_COLLEAGUES: Colleague[] = [
  {
    id: 'ML-2022-084',
    name: 'Nguyễn Minh Anh',
    department: 'Ban Chuyển đổi số & Truyền thông nội bộ',
    jobTitle: 'Product Designer',
  },
  {
    id: 'ML-2020-042',
    name: 'Trần Quốc Bảo',
    department: 'Khối Công nghệ số & IoT',
    jobTitle: 'Kỹ sư Hệ thống',
  },
  {
    id: 'ML-2019-118',
    name: 'Lan Chi',
    department: 'Ban Văn hóa Doanh nghiệp',
    jobTitle: 'Chuyên viên Truyền thông nội bộ',
  },
]

function filterColleagues(query: string): Colleague[] {
  const normalized = query.trim().toLocaleLowerCase('vi')
  return MOCK_COLLEAGUES.filter(
    (colleague) =>
      !normalized ||
      `${colleague.name} ${colleague.id} ${colleague.department} ${colleague.jobTitle}`
        .toLocaleLowerCase('vi')
        .includes(normalized),
  )
}

interface ApiColleague {
  id: string
  employee_id: string
  full_name: string
  department: string
  job_title: string
  avatar_url?: string | null
}

async function apiColleagues(query: string): Promise<Colleague[]> {
  const suffix = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''
  const response = await apiRequest<{ data: ApiColleague[] }>(`/users/colleagues${suffix}`)
  return response.data.map((item) => ({
    id: item.employee_id,
    employeeId: item.employee_id,
    name: item.full_name,
    department: item.department,
    jobTitle: item.job_title,
    avatarUrl: item.avatar_url ?? undefined,
  }))
}

export async function getColleagues(query = ''): Promise<Colleague[]> {
  return isApiMode() ? apiColleagues(query) : filterColleagues(query)
}
