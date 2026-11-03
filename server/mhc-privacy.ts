const MHC_MANAGER = 'MHC_MANAGER'

/** Chỉ vai trò MHC_MANAGER được xem/ghi lý do sức khỏe nhạy cảm của Hội MHC. */
export function canViewMhcSensitive(roles: readonly string[]): boolean {
  return roles.includes(MHC_MANAGER)
}

/**
 * Che lý do sức khỏe với người không có quyền.
 * Mặc định trả null; nơi cần nhãn thay thế (ví dụ bảng vắng) truyền maskedLabel.
 */
export function maskMhcReason(
  reason: string | null | undefined,
  sensitive: boolean,
  maskedLabel: string | null = null,
): string | null {
  if (!reason) return null
  return sensitive ? reason : maskedLabel
}
