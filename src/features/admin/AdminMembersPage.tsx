import { Search, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { getApiUsers, saveApiUserRoles } from './admin-api-service'
import { isApiMode } from '@/lib/api-client'

const SEED = [
  { id: 'ML-2022-084', name: 'Nguyễn Minh Anh', department: 'Ban Chuyển đổi số', role: 'EMPLOYEE' },
  { id: 'ML-2018-031', name: 'Lê Hữu Phước', department: 'Nhân sự & Đào tạo', role: 'HR' },
  {
    id: 'ML-2020-116',
    name: 'Đỗ Hoàng Minh',
    department: 'Đảm bảo chất lượng',
    role: 'CLUB_LEADER',
  },
  { id: 'ML-2016-009', name: 'Trần Thu Hà', department: 'Ban Văn hóa Doanh nghiệp', role: 'ADMIN' },
] as const
const ROLE_LABEL: Record<string, string> = {
  EMPLOYEE: 'Nhân viên',
  CLUB_LEADER: 'Trưởng CLB',
  HR: 'Nhân sự',
  ADMIN: 'Quản trị viên',
}
export function AdminMembersPage() {
  const [query, setQuery] = useState('')
  const [roles, setRoles] = useState<Record<string, string>>(() =>
    Object.fromEntries(SEED.map((item) => [item.id, item.role])),
  )
  const [apiMembers, setApiMembers] = useState<
    Array<{ id: string; employeeId: string; name: string; department: string }>
  >([])
  useEffect(() => {
    if (!isApiMode()) return
    void getApiUsers().then((users) => {
      setApiMembers(
        users.map((item) => ({
          id: item.id,
          employeeId: item.employee_id,
          name: item.full_name,
          department: item.department,
        })),
      )
      setRoles(
        Object.fromEntries(
          users.map((item) => [item.id, (JSON.parse(item.roles) as string[])[0] ?? 'EMPLOYEE']),
        ),
      )
    })
  }, [])
  const source = isApiMode() ? apiMembers : SEED.map((item) => ({ ...item, employeeId: item.id }))
  const members = source.filter((item) =>
    `${item.name} ${item.employeeId} ${item.department}`
      .toLocaleLowerCase('vi')
      .includes(query.toLocaleLowerCase('vi')),
  )
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-3xl font-bold text-navy">Thành viên & Phân quyền</h1>
        <p className="mt-2 text-sm text-text-muted">
          Quản lý vai trò truy cập cho nhân viên và người vận hành.
        </p>
      </header>
      <Card className="p-4">
        <label className="relative block max-w-md">
          <span className="sr-only">Tìm thành viên</span>
          <Search className="absolute left-3 top-3 size-5 text-text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="field-control pl-10"
            placeholder="Tên, mã nhân viên hoặc phòng ban…"
          />
        </label>
      </Card>
      <Card flush className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="bg-background text-xs uppercase text-text-muted">
              <tr>
                <th className="p-4">Nhân viên</th>
                <th className="p-4">Phòng ban</th>
                <th className="p-4">Vai trò</th>
                <th className="p-4">Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {members.map((item) => (
                <tr key={item.id} className="border-t border-border">
                  <td className="p-4">
                    <strong className="text-navy">{item.name}</strong>
                    <p className="text-xs text-text-muted">{item.employeeId}</p>
                  </td>
                  <td className="p-4">{item.department}</td>
                  <td className="p-4">
                    <Select
                      aria-label={`Vai trò của ${item.name}`}
                      value={roles[item.id]}
                      onChange={(e) => {
                        setRoles((current) => ({ ...current, [item.id]: e.target.value }))
                        if (isApiMode()) void saveApiUserRoles(item.id, [e.target.value])
                      }}
                      options={Object.entries(ROLE_LABEL).map(([value, label]) => ({
                        value,
                        label,
                      }))}
                    />
                  </td>
                  <td className="p-4">
                    <Badge variant="success" icon={<ShieldCheck className="size-3" />}>
                      Đang hoạt động
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
