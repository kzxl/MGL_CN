import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'

import { useAuth } from '@/features/auth/AuthContext'
import type { UserRole } from '@/features/auth/auth-types'
import { EMPLOYEE_BOTTOM_NAV, EMPLOYEE_SIDEBAR_NAV, type NavItem } from '@/lib/navigation'
import { apiRequest, isApiMode } from '@/lib/api-client'

export interface NavigationConfigItem {
  key: string
  visible: boolean
}

export const NAVIGATION_STORAGE_KEY = 'mylan-connect:navigation:v1'

export const DEFAULT_NAVIGATION_CONFIG: NavigationConfigItem[] = EMPLOYEE_SIDEBAR_NAV.filter(
  (item): item is NavItem & { key: string } => Boolean(item.key),
).map((item) => ({ key: item.key, visible: true }))

export const navigationKeys = {
  all: ['navigation'] as const,
  config: () => [...navigationKeys.all, 'config'] as const,
}

function isConfigItem(value: unknown): value is NavigationConfigItem {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as NavigationConfigItem).key === 'string' &&
    typeof (value as NavigationConfigItem).visible === 'boolean'
  )
}

function normalizeConfig(value: unknown): NavigationConfigItem[] {
  if (!Array.isArray(value)) return DEFAULT_NAVIGATION_CONFIG
  const parsed = value.filter(isConfigItem)
  if (parsed.length === 0) return DEFAULT_NAVIGATION_CONFIG
  const validKeys = new Set(DEFAULT_NAVIGATION_CONFIG.map((item) => item.key))
  const seen = new Set<string>()
  const ordered: NavigationConfigItem[] = []
  // Giữ nguyên thứ tự đã lưu từ server/localStorage và loại bỏ các key cũ không còn tồn tại
  for (const item of parsed) {
    if (!validKeys.has(item.key) || seen.has(item.key)) continue
    seen.add(item.key)
    ordered.push({ key: item.key, visible: item.visible })
  }
  // Bổ sung các mục mới (nếu có) chưa có trong cấu hình đã lưu
  for (const base of DEFAULT_NAVIGATION_CONFIG) {
    if (!seen.has(base.key)) {
      ordered.push(base)
    }
  }
  return ordered
}

function loadMockConfig(): NavigationConfigItem[] {
  try {
    const raw = localStorage.getItem(NAVIGATION_STORAGE_KEY)
    return raw ? normalizeConfig(JSON.parse(raw)) : DEFAULT_NAVIGATION_CONFIG
  } catch {
    return DEFAULT_NAVIGATION_CONFIG
  }
}

export async function getNavigationConfig(): Promise<NavigationConfigItem[]> {
  if (!isApiMode()) return loadMockConfig()
  const response = await apiRequest<{ data: NavigationConfigItem[] }>('/navigation')
  return normalizeConfig(response.data)
}

export async function saveNavigationConfig(
  items: NavigationConfigItem[],
): Promise<NavigationConfigItem[]> {
  if (!isApiMode()) {
    const normalized = normalizeConfig(items)
    localStorage.setItem(NAVIGATION_STORAGE_KEY, JSON.stringify(normalized))
    return normalized
  }
  const response = await apiRequest<{ data: NavigationConfigItem[] }>('/admin/navigation', {
    method: 'PUT',
    body: JSON.stringify({ items }),
  })
  return normalizeConfig(response.data)
}

export function useNavigationConfig() {
  return useQuery({
    queryKey: navigationKeys.config(),
    queryFn: getNavigationConfig,
    staleTime: 30_000,
  })
}

function orderItems(items: NavItem[], config: NavigationConfigItem[]): NavItem[] {
  const positions = new Map(config.map((item, index) => [item.key, index]))
  return [...items].sort((left, right) => {
    const leftPosition = left.key ? (positions.get(left.key) ?? Number.MAX_SAFE_INTEGER) : 0
    const rightPosition = right.key ? (positions.get(right.key) ?? Number.MAX_SAFE_INTEGER) : 0
    return leftPosition - rightPosition
  })
}

export function filterEmployeeNav(
  items: NavItem[],
  config: NavigationConfigItem[],
  roles: UserRole[],
  preserveOrder = false,
): NavItem[] {
  const visibility = new Map(config.map((item) => [item.key, item.visible]))
  const filtered = items.filter((item) => {
    if (item.roles && !item.roles.some((role) => roles.includes(role))) return false
    if (item.key && visibility.get(item.key) === false) return false
    return true
  })
  return preserveOrder ? filtered : orderItems(filtered, config)
}

export function useEmployeeSidebarItems(): NavItem[] {
  const { user } = useAuth()
  const config = useNavigationConfig().data ?? DEFAULT_NAVIGATION_CONFIG
  return useMemo(
    () => filterEmployeeNav(EMPLOYEE_SIDEBAR_NAV, config, user?.roles ?? []),
    [config, user?.roles],
  )
}

export function useEmployeeBottomItems(): NavItem[] {
  const config = useNavigationConfig().data ?? DEFAULT_NAVIGATION_CONFIG
  return useMemo(() => filterEmployeeNav(EMPLOYEE_BOTTOM_NAV, config, [], true), [config])
}

export function useNavigationItemVisible(key: string): boolean {
  const config = useNavigationConfig().data ?? DEFAULT_NAVIGATION_CONFIG
  return config.find((item) => item.key === key)?.visible ?? key !== 'chat'
}
