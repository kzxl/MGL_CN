/** Thứ tự mặc định của sidebar nhân viên. Chat tạm ẩn cho đến khi vận hành lại. */
export const EMPLOYEE_NAV_KEYS = [
  'home',
  'search',
  'events',
  'tournaments',
  'clubs',
  'club-stats',
  'community',
  'chat',
  'calendar',
  'tickets',
  'my-club',
  'mhc',
  'admin',
  'mhc-admin',
  'notifications',
  'profile',
] as const

export function defaultEmployeeNavVisibility(key: string): boolean {
  return key !== 'chat'
}
