const REMEMBERED_EMPLOYEE_CODE_KEY = 'mylan-connect:remembered-employee-code:v1'

/** Chỉ ghi nhớ mã nhân viên; mật khẩu không bao giờ được lưu trong storage của app. */
export function loadRememberedEmployeeCode(): string {
  try {
    return window.localStorage.getItem(REMEMBERED_EMPLOYEE_CODE_KEY) ?? ''
  } catch {
    return ''
  }
}

export function saveRememberedEmployeeCode(employeeCode: string | null): void {
  try {
    if (employeeCode) window.localStorage.setItem(REMEMBERED_EMPLOYEE_CODE_KEY, employeeCode)
    else window.localStorage.removeItem(REMEMBERED_EMPLOYEE_CODE_KEY)
  } catch {
    // localStorage không khả dụng — bỏ qua, form vẫn đăng nhập bình thường.
  }
}

interface PasswordCredentialConstructor {
  new (data: { id: string; password: string; name?: string }): Credential
}

/**
 * Nhờ trình duyệt/password manager lưu mật khẩu (nếu môi trường hỗ trợ).
 * App không ghi mật khẩu vào localStorage hay database.
 */
export async function savePasswordWithBrowser(
  employeeCode: string,
  password: string,
): Promise<void> {
  const PasswordCredential = (
    window as Window & { PasswordCredential?: PasswordCredentialConstructor }
  ).PasswordCredential
  if (!PasswordCredential || !navigator.credentials?.store) return
  try {
    await navigator.credentials.store(
      new PasswordCredential({ id: employeeCode, password, name: employeeCode }),
    )
  } catch {
    // Trình duyệt không cho lưu (HTTP, chế độ riêng tư...) — không ảnh hưởng đăng nhập.
  }
}
