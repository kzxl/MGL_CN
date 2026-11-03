import { useEffect, useMemo, useState } from 'react'
import { Save, Search, ShieldCheck } from 'lucide-react'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Checkbox } from '@/components/ui/Checkbox'
import { useToast } from '@/components/ui/toast-context'
import { useAuth } from '@/features/auth/AuthContext'
import type { UserRole } from '@/features/auth/auth-types'
import { isApiMode } from '@/lib/api-client'
import { getApiUsers, saveApiUserRoles } from './admin-api-service'

const ALL_ROLES: Array<{ value: UserRole; label: string; description: string }> = [
  {
    value: 'EMPLOYEE',
    label: 'Nhân viên',
    description: 'Cổng nhân viên, sự kiện, CLB, Hội MHC và hồ sơ cá nhân.',
  },
  {
    value: 'CLUB_LEADER',
    label: 'Trưởng CLB',
    description: 'Quản lý CLB được giao tại /my-club: tạo buổi tập, xem thành viên và điểm danh.',
  },
  {
    value: 'HR',
    label: 'Nhân sự',
    description:
      'Dashboard, sự kiện, check-in, CLB, duyệt, báo cáo, thành viên (chỉ đọc quyền) và cài đặt. Dữ liệu sức khỏe MHC bị che.',
  },
  {
    value: 'ADMIN',
    label: 'Quản trị viên',
    description: 'Toàn quyền quản trị, phân quyền tài khoản, gán trưởng CLB và API Console.',
  },
  {
    value: 'MHC_MANAGER',
    label: 'Quản lý MHC',
    description:
      'Quản lý Hội MHC và xem dữ liệu sức khỏe chi tiết; không vào các trang admin khác.',
  },
]
const ROLE_LABEL = Object.fromEntries(ALL_ROLES.map((role) => [role.value, role.label])) as Record<
  UserRole,
  string
>
const VALID_ROLES = new Set<string>(ALL_ROLES.map((role) => role.value))

interface MemberRow {
  id: string
  employeeId: string
  name: string
  department: string
  email: string
  roles: UserRole[]
}

const SEED: MemberRow[] = [
  {
    id: 'ML-2022-084',
    employeeId: 'ML-2022-084',
    name: 'Nguyễn Minh Anh',
    department: 'Ban Chuyển đổi số',
    email: 'minhanh@mylan.vn',
    roles: ['EMPLOYEE'],
  },
  {
    id: 'ML-2018-031',
    employeeId: 'ML-2018-031',
    name: 'Lê Hữu Phước',
    department: 'Nhân sự & Đào tạo',
    email: 'huuphuoc@mylan.vn',
    roles: ['EMPLOYEE', 'HR'],
  },
  {
    id: 'ML-2020-116',
    employeeId: 'ML-2020-116',
    name: 'Đỗ Hoàng Minh',
    department: 'Đảm bảo chất lượng',
    email: 'hoangminh@mylan.vn',
    roles: ['EMPLOYEE', 'CLUB_LEADER'],
  },
  {
    id: 'ML-2016-009',
    employeeId: 'ML-2016-009',
    name: 'Trần Thu Hà',
    department: 'Ban Văn hóa Doanh nghiệp',
    email: 'thuha@mylan.vn',
    roles: ['EMPLOYEE', 'ADMIN'],
  },
]

function parseRoles(raw: unknown): UserRole[] {
  if (Array.isArray(raw)) {
    const roles = raw.filter(
      (role): role is UserRole => typeof role === 'string' && VALID_ROLES.has(role),
    )
    return roles.length > 0 ? roles : ['EMPLOYEE']
  }
  if (typeof raw === 'string') {
    try {
      return parseRoles(JSON.parse(raw) as unknown)
    } catch {
      return ['EMPLOYEE']
    }
  }
  return ['EMPLOYEE']
}

function sameRoles(left: UserRole[], right: UserRole[]) {
  if (left.length !== right.length) return false
  const rightSet = new Set(right)
  return left.every((role) => rightSet.has(role))
}

export function AdminMembersPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const isAdmin = user?.roles.includes('ADMIN') ?? false
  const [query, setQuery] = useState('')
  const [members, setMembers] = useState<MemberRow[]>(() => (isApiMode() ? [] : SEED))
  const [drafts, setDrafts] = useState<Record<string, UserRole[]>>(() =>
    isApiMode() ? {} : Object.fromEntries(SEED.map((member) => [member.id, member.roles])),
  )
  const [loading, setLoading] = useState(isApiMode())
  const [loadError, setLoadError] = useState('')
  const [savingId, setSavingId] = useState('')

  useEffect(() => {
    if (!isApiMode()) return
    let active = true
    void getApiUsers()
      .then((users) => {
        if (!active) return
        const rows: MemberRow[] = users.map((item) => ({
          id: item.id,
          employeeId: item.employee_id,
          name: item.full_name,
          department: item.department,
          email: item.email,
          roles: parseRoles(item.roles),
        }))
        setMembers(rows)
        setDrafts(Object.fromEntries(rows.map((member) => [member.id, member.roles])))
      })
      .catch((caught) => {
        if (!active) return
        setLoadError(
          caught instanceof Error ? caught.message : 'Không tải được danh sách tài khoản.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const visibleMembers = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('vi')
    return members.filter((member) =>
      `${member.name} ${member.employeeId} ${member.department} ${member.email}`
        .toLocaleLowerCase('vi')
        .includes(normalized),
    )
  }, [members, query])

  function toggleRole(memberId: string, role: UserRole) {
    if (!isAdmin) return
    setDrafts((current) => {
      const selected = current[memberId] ?? []
      return {
        ...current,
        [memberId]: selected.includes(role)
          ? selected.filter((item) => item !== role)
          : [...selected, role],
      }
    })
  }

  async function saveRoles(member: MemberRow) {
    const roles = drafts[member.id] ?? member.roles
    if (roles.length === 0) {
      toast('Tài khoản phải có ít nhất một vai trò.', { variant: 'error' })
      return
    }
    setSavingId(member.id)
    try {
      if (isApiMode()) await saveApiUserRoles(member.id, roles)
      setMembers((current) =>
        current.map((item) => (item.id === member.id ? { ...item, roles } : item)),
      )
      setDrafts((current) => ({ ...current, [member.id]: roles }))
      toast(`Đã cập nhật quyền cho ${member.name}.`, { variant: 'success' })
    } catch (caught) {
      toast(caught instanceof Error ? caught.message : 'Không thể cập nhật quyền.', {
        variant: 'error',
      })
    } finally {
      setSavingId('')
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-3xl font-bold text-navy">Thành viên &amp; Phân quyền</h1>
        <p className="mt-2 max-w-3xl text-sm text-text-muted">
          Quản lý vai trò truy cập cho nhân viên và người vận hành. Chỉ tài khoản ADMIN được thay
          đổi phân quyền; thay đổi có hiệu lực ở request kế tiếp, refresh session bị thu hồi khi mất
          quyền đặc quyền. Danh sách này là tài khoản nội bộ của app (demo + tài khoản đã đăng nhập
          hoặc được đồng bộ từ MLG), không phải toàn bộ danh bạ nhân viên trên MLG API.
        </p>
        {!isAdmin && (
          <div className="mt-3 rounded-lg border border-warning/30 bg-warning/5 p-3 text-sm text-warning">
            Bạn đang xem ở chế độ chỉ đọc. Cần quyền ADMIN để sửa phân quyền.
          </div>
        )}
      </header>

      <Card className="p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <label className="relative block w-full max-w-md">
            <span className="sr-only">Tìm thành viên</span>
            <Search className="absolute left-3 top-3 size-5 text-text-muted" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="field-control pl-10"
              placeholder="Tên, mã nhân viên hoặc phòng ban…"
            />
          </label>
          <Badge variant="info">{visibleMembers.length} tài khoản</Badge>
        </div>
      </Card>

      <Card className="p-4">
        <h2 className="text-sm font-bold text-navy">Các vai trò</h2>
        <dl className="mt-3 grid gap-3 lg:grid-cols-2">
          {ALL_ROLES.map((role) => (
            <div key={role.value} className="rounded-lg bg-background p-3">
              <dt className="text-sm font-semibold text-navy">{role.label}</dt>
              <dd className="mt-0.5 text-xs text-text-muted">{role.description}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card flush className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead className="bg-background text-xs uppercase text-text-muted">
              <tr>
                <th className="p-4">Nhân viên</th>
                <th className="p-4">Phòng ban</th>
                <th className="p-4">Vai trò</th>
                <th className="p-4">Trạng thái</th>
                <th className="p-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-text-muted">
                    Đang tải danh sách tài khoản…
                  </td>
                </tr>
              )}
              {!loading && loadError && (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-error">
                    {loadError}
                  </td>
                </tr>
              )}
              {!loading && !loadError && visibleMembers.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-text-muted">
                    Không tìm thấy tài khoản phù hợp.
                  </td>
                </tr>
              )}
              {!loading &&
                !loadError &&
                visibleMembers.map((member) => {
                  const selected = drafts[member.id] ?? member.roles
                  const changed = !sameRoles(selected, member.roles)
                  return (
                    <tr key={member.id} className="border-t border-border align-top">
                      <td className="p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="text-navy">{member.name}</strong>
                          {member.id === user?.id && <Badge variant="primary">Bạn</Badge>}
                          {member.employeeId.startsWith('ML-') && (
                            <Badge variant="neutral">Demo</Badge>
                          )}
                        </div>
                        <p className="text-xs text-text-muted">{member.employeeId}</p>
                      </td>
                      <td className="p-4">
                        <p>{member.department}</p>
                        {member.email && <p className="text-xs text-text-muted">{member.email}</p>}
                      </td>
                      <td className="p-4">
                        {isAdmin ? (
                          <div className="flex flex-wrap gap-x-4 gap-y-2">
                            {ALL_ROLES.map((role) => (
                              <Checkbox
                                key={role.value}
                                label={role.label}
                                checked={selected.includes(role.value)}
                                onChange={() => toggleRole(member.id, role.value)}
                              />
                            ))}
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {member.roles.map((role) => (
                              <Badge key={role} variant="info">
                                {ROLE_LABEL[role]}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="p-4">
                        <Badge variant="success" icon={<ShieldCheck className="size-3" />}>
                          Đang hoạt động
                        </Badge>
                      </td>
                      <td className="p-4">
                        {isAdmin && (
                          <div className="flex justify-end gap-2">
                            {changed && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setDrafts((current) => ({
                                    ...current,
                                    [member.id]: member.roles,
                                  }))
                                }
                              >
                                Hoàn tác
                              </Button>
                            )}
                            <Button
                              size="sm"
                              disabled={!changed || selected.length === 0}
                              loading={savingId === member.id}
                              onClick={() => void saveRoles(member)}
                            >
                              <Save aria-hidden="true" className="size-4" />
                              Lưu
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
