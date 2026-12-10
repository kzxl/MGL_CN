/** Thứ tự mặc định của sidebar nhân viên (đồng bộ với EMPLOYEE_SIDEBAR_NAV). */
export const EMPLOYEE_NAV_KEYS = [
  'home',
  'community',
  'chat',
  'clubs',
  'leaderboard',
  'events',
  'tournaments',
  'calendar',
  'tickets',
  'mhc',
  'notifications',
  'profile',
  'admin',
  'mhc-admin',
] as const

export function defaultEmployeeNavVisibility(_key: string): boolean {
  return true
}
