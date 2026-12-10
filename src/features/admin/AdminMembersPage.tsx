import { useEffect, useMemo, useState } from 'react'
import {
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  UserCheck,
} from 'lucide-react'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Checkbox } from '@/components/ui/Checkbox'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/toast-context'
import { useAuth } from '@/features/auth/AuthContext'
import type { UserRole } from '@/features/auth/auth-types'
import { apiRequest, isApiMode } from '@/lib/api-client'
import { formatShortDate } from '@/features/events/event-format'
import { formatAuditEntry, type AuditLogItem } from './admin-audit-format'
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
  completedOnboarding?: boolean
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
  const [roleFilter, setRoleFilter] = useState<string>('ALL')
  const [departmentFilter, setDepartmentFilter] = useState<string>('ALL')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [sortOption, setSortOption] = useState<'NAME_ASC' | 'NAME_DESC' | 'ID_ASC' | 'ID_DESC'>('NAME_ASC')
  const [pageSize, setPageSize] = useState<number>(25)
  const [currentPage, setCurrentPage] = useState<number>(1)

  const [members, setMembers] = useState<MemberRow[]>(() => (isApiMode() ? [] : SEED))
  const [drafts, setDrafts] = useState<Record<string, UserRole[]>>(() =>
    isApiMode() ? {} : Object.fromEntries(SEED.map((member) => [member.id, member.roles])),
  )
  const [loading, setLoading] = useState(isApiMode())
  const [loadError, setLoadError] = useState('')
  const [savingId, setSavingId] = useState('')

  // Bulk actions
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkModalOpen, setBulkModalOpen] = useState(false)
  const [bulkActionRole, setBulkActionRole] = useState<UserRole>('CLUB_LEADER')
  const [bulkActionType, setBulkActionType] = useState<'ADD' | 'REMOVE'>('ADD')
  const [bulkSaving, setBulkSaving] = useState(false)
  const [syncingAvatars, setSyncingAvatars] = useState(false)

  async function handleSyncAvatars() {
    setSyncingAvatars(true)
    try {
      const res = await apiRequest<{
        data: {
          totalUsers: number
          synced: number
          skippedCustom: number
          alreadyHad: number
          noPhoto: number
        }
      }>('/admin/members/sync-avatars', { method: 'POST' })
      const d = res.data
      toast(
        `Đã đồng bộ ${d.synced} ảnh đại diện mới từ MLG API (${d.alreadyHad} đã có sẵn, ${d.skippedCustom} ảnh tự tải lên, ${d.noPhoto} chưa có ảnh trên MLG).`,
        { variant: 'success' },
      )
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : 'Không thể đồng bộ ảnh đại diện từ MLG API. Hãy đăng nhập bằng tài khoản MLG trước.',
        { variant: 'error' },
      )
    } finally {
      setSyncingAvatars(false)
    }
  }
  const [roleLogs, setRoleLogs] = useState<AuditLogItem[]>([])

  const fetchRoleLogs = () => {
    if (!isApiMode()) return
    apiRequest<{ data: AuditLogItem[] }>('/admin/audit-logs')
      .then((res) => {
        setRoleLogs((res.data || []).filter((l) => l.action === 'USER_ROLES_UPDATE'))
      })
      .catch(() => {})
  }

  useEffect(() => {
    fetchRoleLogs()
  }, [])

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
          completedOnboarding: Boolean(item.completed_onboarding),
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

  const departments = useMemo(() => {
    const set = new Set<string>()
    members.forEach((m) => {
      if (m.department && m.department !== 'Chưa cập nhật') set.add(m.department)
    })
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'))
  }, [members])

  const filteredMembers = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('vi')
    return members
      .filter((member) => {
        if (normalized) {
          const match = `${member.name} ${member.employeeId} ${member.department} ${member.email}`
            .toLocaleLowerCase('vi')
            .includes(normalized)
          if (!match) return false
        }
        if (roleFilter !== 'ALL') {
          const currentRoles = drafts[member.id] ?? member.roles
          if (!currentRoles.includes(roleFilter as UserRole)) return false
        }
        if (departmentFilter !== 'ALL') {
          if (member.department !== departmentFilter) return false
        }
        if (statusFilter === 'ACTIVE' && member.completedOnboarding === false) return false
        if (statusFilter === 'ONBOARDING' && member.completedOnboarding !== false) return false
        return true
      })
      .sort((a, b) => {
        if (sortOption === 'NAME_ASC') return a.name.localeCompare(b.name, 'vi')
        if (sortOption === 'NAME_DESC') return b.name.localeCompare(a.name, 'vi')
        if (sortOption === 'ID_ASC') return a.employeeId.localeCompare(b.employeeId)
        if (sortOption === 'ID_DESC') return b.employeeId.localeCompare(a.employeeId)
        return 0
      })
  }, [members, drafts, query, roleFilter, departmentFilter, statusFilter, sortOption])

  const totalPages = Math.max(1, Math.ceil(filteredMembers.length / pageSize))
  const paginatedMembers = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return filteredMembers.slice(start, start + pageSize)
  }, [filteredMembers, currentPage, pageSize])

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [query, roleFilter, departmentFilter, statusFilter, sortOption, pageSize])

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
      fetchRoleLogs()
    } catch (caught) {
      toast(caught instanceof Error ? caught.message : 'Không thể cập nhật quyền.', {
        variant: 'error',
      })
    } finally {
      setSavingId('')
    }
  }

  // Bulk selection helpers
  const allCurrentSelected =
    paginatedMembers.length > 0 && paginatedMembers.every((m) => selectedIds.has(m.id))

  function toggleSelectAllCurrent() {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (allCurrentSelected) {
        paginatedMembers.forEach((m) => next.delete(m.id))
      } else {
        paginatedMembers.forEach((m) => next.add(m.id))
      }
      return next
    })
  }

  function toggleSelectRow(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function handleBulkApply() {
    if (selectedIds.size === 0) return
    setBulkSaving(true)
    const targetIds = Array.from(selectedIds)
    let successCount = 0

    try {
      for (const id of targetIds) {
        const currentRoles = drafts[id] ?? members.find((m) => m.id === id)?.roles ?? ['EMPLOYEE']
        let newRoles = [...currentRoles]
        if (bulkActionType === 'ADD') {
          if (!newRoles.includes(bulkActionRole)) newRoles.push(bulkActionRole)
        } else {
          newRoles = newRoles.filter((r) => r !== bulkActionRole)
          if (newRoles.length === 0) newRoles = ['EMPLOYEE']
        }
        if (isApiMode()) {
          await saveApiUserRoles(id, newRoles)
        }
        setMembers((current) =>
          current.map((item) => (item.id === id ? { ...item, roles: newRoles } : item)),
        )
        setDrafts((current) => ({ ...current, [id]: newRoles }))
        successCount += 1
      }
      toast(
        `Đã ${bulkActionType === 'ADD' ? 'gán' : 'gỡ'} vai trò ${ROLE_LABEL[bulkActionRole]} cho ${successCount} tài khoản.`,
        { variant: 'success' },
      )
      setSelectedIds(new Set())
      setBulkModalOpen(false)
      fetchRoleLogs()
    } catch (caught) {
      toast(caught instanceof Error ? caught.message : 'Lỗi khi cập nhật hàng loạt.', {
        variant: 'error',
      })
    } finally {
      setBulkSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      <header className="rounded-xl bg-surface p-5 shadow-card">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-3xl font-bold text-navy">Thành viên &amp; Phân quyền</h1>
            <p className="mt-2 max-w-3xl text-sm text-text-muted">
              Quản lý tài khoản và phân quyền truy cập hệ thống. Chỉ tài khoản ADMIN được thay đổi
              phân quyền; thay đổi có hiệu lực ngay lập tức.
            </p>
          </div>
          {isApiMode() && (
            <Button
              variant="secondary"
              loading={syncingAvatars}
              iconLeft={<RefreshCw aria-hidden="true" className="size-4" />}
              onClick={() => void handleSyncAvatars()}
              title="Kéo ảnh đại diện của toàn bộ nhân viên từ MLG API về lưu dạng file tĩnh nhẹ DB"
            >
              Đồng bộ ảnh từ MLG
            </Button>
          )}
        </div>
        {!isAdmin && (
          <div className="mt-3 rounded-lg border border-warning/30 bg-warning/5 p-3 text-sm text-warning">
            Bạn đang xem ở chế độ chỉ đọc. Cần quyền ADMIN để chỉnh sửa phân quyền.
          </div>
        )}
      </header>

      {/* Filter and Search Bar */}
      <Card className="p-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="relative flex-1">
              <span className="sr-only">Tìm thành viên</span>
              <Search className="absolute left-3 top-3 size-5 text-text-muted" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="field-control pl-10"
                placeholder="Tìm theo tên, mã nhân viên, phòng ban hoặc email…"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                aria-label="Lọc theo vai trò"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                options={[
                  { value: 'ALL', label: 'Tất cả vai trò' },
                  ...ALL_ROLES.map((r) => ({ value: r.value, label: r.label })),
                ]}
              />
              <Select
                aria-label="Lọc theo trạng thái"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={[
                  { value: 'ALL', label: 'Tất cả trạng thái' },
                  { value: 'ACTIVE', label: 'Đang làm việc' },
                  { value: 'ONBOARDING', label: 'Chờ onboarding' },
                ]}
              />
              <Select
                aria-label="Lọc theo phòng ban"
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                options={[
                  { value: 'ALL', label: 'Tất cả phòng ban' },
                  ...departments.map((d) => ({ value: d, label: d })),
                ]}
              />
              <Select
                aria-label="Sắp xếp"
                value={sortOption}
                onChange={(e) =>
                  setSortOption(e.target.value as 'NAME_ASC' | 'NAME_DESC' | 'ID_ASC' | 'ID_DESC')
                }
                options={[
                  { value: 'NAME_ASC', label: 'Tên A → Z' },
                  { value: 'NAME_DESC', label: 'Tên Z → A' },
                  { value: 'ID_ASC', label: 'Mã NV ↑' },
                  { value: 'ID_DESC', label: 'Mã NV ↓' },
                ]}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-text-muted">
            <span>
              Tìm thấy <strong>{filteredMembers.length}</strong> tài khoản
              {filteredMembers.length !== members.length && ` (trên tổng số ${members.length})`}
            </span>
            <div className="flex items-center gap-2">
              <span>Hiển thị:</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="rounded border border-border bg-background px-2 py-1 text-xs"
              >
                <option value={20}>20 dòng</option>
                <option value={25}>25 dòng</option>
                <option value={50}>50 dòng</option>
                <option value={100}>100 dòng</option>
              </select>
            </div>
          </div>
        </div>
      </Card>

      {/* Floating / Sticky Bulk Action Bar */}
      {isAdmin && selectedIds.size > 0 && (
        <div className="sticky top-20 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/10 p-4 shadow-lg backdrop-blur-md">
          <div className="flex items-center gap-2">
            <CheckSquare className="size-5 text-primary" />
            <span className="text-sm font-bold text-navy">
              Đã chọn <strong>{selectedIds.size}</strong> tài khoản
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => setSelectedIds(new Set())}>
              Bỏ chọn
            </Button>
            <Button size="sm" variant="primary" onClick={() => setBulkModalOpen(true)}>
              <UserCheck className="mr-1 size-4" />
              Đổi vai trò hàng loạt
            </Button>
          </div>
        </div>
      )}

      {/* Table */}
      <Card flush className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead className="bg-background text-xs uppercase text-text-muted">
              <tr>
                {isAdmin && (
                  <th className="w-12 p-4 text-center">
                    <input
                      type="checkbox"
                      aria-label="Chọn tất cả trên trang hiện tại"
                      checked={allCurrentSelected}
                      onChange={toggleSelectAllCurrent}
                      className="size-4 rounded border-border text-primary focus:ring-primary"
                    />
                  </th>
                )}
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
                  <td colSpan={isAdmin ? 6 : 5} className="p-8 text-center text-text-muted">
                    Đang tải danh sách tài khoản…
                  </td>
                </tr>
              )}
              {!loading && loadError && (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} className="p-8 text-center text-error">
                    {loadError}
                  </td>
                </tr>
              )}
              {!loading && !loadError && paginatedMembers.length === 0 && (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} className="p-8 text-center text-text-muted">
                    Không tìm thấy tài khoản phù hợp với điều kiện lọc.
                  </td>
                </tr>
              )}
              {!loading &&
                !loadError &&
                paginatedMembers.map((member) => {
                  const selected = drafts[member.id] ?? member.roles
                  const changed = !sameRoles(selected, member.roles)
                  const isChecked = selectedIds.has(member.id)
                  return (
                    <tr
                      key={member.id}
                      className={`border-t border-border align-top transition-colors ${isChecked ? 'bg-primary/5' : 'hover:bg-background/50'}`}
                    >
                      {isAdmin && (
                        <td className="p-4 text-center">
                          <input
                            type="checkbox"
                            aria-label={`Chọn ${member.name}`}
                            checked={isChecked}
                            onChange={() => toggleSelectRow(member.id)}
                            className="size-4 rounded border-border text-primary focus:ring-primary"
                          />
                        </td>
                      )}
                      <td className="p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="text-navy">{member.name}</strong>
                          {member.id === user?.id && <Badge variant="primary">Bạn</Badge>}
                          {member.employeeId.startsWith('ML-') && (
                            <Badge variant="neutral">Demo</Badge>
                          )}
                        </div>
                        <p className="text-xs font-mono text-text-muted">{member.employeeId}</p>
                      </td>
                      <td className="p-4">
                        <p className="font-medium text-navy">{member.department || 'Chưa cập nhật'}</p>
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

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border px-5 py-4">
            <span className="text-xs text-text-muted">
              Trang <strong>{currentPage}</strong> / <strong>{totalPages}</strong> (
              {(currentPage - 1) * pageSize + 1} –{' '}
              {Math.min(currentPage * pageSize, filteredMembers.length)} trên{' '}
              {filteredMembers.length})
            </span>
            <div className="flex items-center gap-1">
              <Button
                size="sm"
                variant="secondary"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="size-4" />
                Trước
              </Button>
              <div className="hidden items-center gap-1 sm:flex">
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNum: number
                  if (totalPages <= 5) pageNum = i + 1
                  else if (currentPage <= 3) pageNum = i + 1
                  else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + i
                  else pageNum = currentPage - 2 + i
                  return (
                    <button
                      key={pageNum}
                      onClick={() => setCurrentPage(pageNum)}
                      className={`size-8 rounded text-xs font-bold transition-colors ${
                        currentPage === pageNum
                          ? 'bg-primary text-white'
                          : 'text-text-muted hover:bg-background'
                      }`}
                    >
                      {pageNum}
                    </button>
                  )
                })}
              </div>
              <Button
                size="sm"
                variant="secondary"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              >
                Sau
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Nhật ký phân quyền & đổi vai trò riêng biệt */}
      <Card className="p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-navy">
              <ShieldCheck className="size-5 text-primary" />
              Nhật ký đổi vai trò & phân quyền thành viên
            </h2>
            <p className="mt-1 text-xs text-text-muted">
              Lịch sử ghi nhận các thao tác phân quyền quản trị (HR, ADMIN, Trưởng CLB, MHC).
            </p>
          </div>
          <Badge variant="neutral">{roleLogs.length} bản ghi</Badge>
        </div>

        <div className="mt-4">
          {roleLogs.length === 0 ? (
            <p className="py-6 text-center text-sm text-text-muted">
              Chưa có thao tác đổi vai trò nào được ghi nhận.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-text-muted">
                    <th className="pb-2.5 font-semibold">Thời gian</th>
                    <th className="pb-2.5 font-semibold">Người thực hiện</th>
                    <th className="pb-2.5 font-semibold">Thành viên được phân quyền</th>
                    <th className="pb-2.5 font-semibold">Thay đổi vai trò</th>
                    <th className="pb-2.5 font-semibold text-right">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {roleLogs.map((log) => {
                    const { detailText } = formatAuditEntry(log)
                    return (
                      <tr key={log.id} className="hover:bg-surface-elevated transition-colors">
                        <td className="py-2.5 font-medium text-text-muted whitespace-nowrap">
                          {formatShortDate(log.created_at)}
                        </td>
                        <td className="py-2.5 whitespace-nowrap">
                          <span className="font-semibold text-navy">
                            {log.actor_name || log.actor_id}
                          </span>
                          {log.actor_employee_id && (
                            <span className="ml-1 text-[11px] text-text-muted">
                              ({log.actor_employee_id})
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 whitespace-nowrap font-medium text-navy">
                          {log.target_name ? (
                            <span>
                              {log.target_name}{' '}
                              <span className="text-text-muted font-normal">
                                ({log.target_employee_id || ''})
                              </span>
                            </span>
                          ) : (
                            <span className="text-text-muted">Mã: {log.entity_id}</span>
                          )}
                        </td>
                        <td className="py-2.5">
                          <p className="font-medium text-text max-w-md truncate">{detailText}</p>
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <Badge variant="success">Thành công</Badge>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Card>

      {/* Bulk Action Modal */}
      <Dialog open={bulkModalOpen} onOpenChange={setBulkModalOpen}>
        <DialogContent
          title="Đổi vai trò hàng loạt"
          description={`Áp dụng thay đổi quyền cho ${selectedIds.size} tài khoản đã chọn.`}
        >
          <div className="space-y-4">
            <div className="rounded-lg bg-background p-4 text-sm">
              <p className="font-semibold text-navy">
                Số lượng tài khoản áp dụng: <strong>{selectedIds.size}</strong>
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-text-muted">Thao tác</label>
                  <Select
                    value={bulkActionType}
                    onChange={(e) => setBulkActionType(e.target.value as 'ADD' | 'REMOVE')}
                    options={[
                      { value: 'ADD', label: 'Bổ sung vai trò' },
                      { value: 'REMOVE', label: 'Thu hồi vai trò' },
                    ]}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-text-muted">Vai trò</label>
                  <Select
                    value={bulkActionRole}
                    onChange={(e) => setBulkActionRole(e.target.value as UserRole)}
                    options={ALL_ROLES.map((r) => ({ value: r.value, label: r.label }))}
                  />
                </div>
              </div>
            </div>

            <p className="text-xs text-text-muted">
              Lưu ý: Mọi tài khoản luôn giữ ít nhất vai trò &quot;Nhân viên&quot; (EMPLOYEE). Thay
              đổi phân quyền sẽ có hiệu lực ngay lập tức.
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <Button
                variant="secondary"
                disabled={bulkSaving}
                onClick={() => setBulkModalOpen(false)}
              >
                Hủy bỏ
              </Button>
              <Button variant="primary" loading={bulkSaving} onClick={() => void handleBulkApply()}>
                Xác nhận áp dụng
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
