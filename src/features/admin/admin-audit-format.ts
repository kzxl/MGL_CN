export interface AuditLogItem {
  id: string
  actor_id?: string
  action: string
  entity_type?: string
  entity_id?: string
  detail: string
  created_at: string
  actor_name?: string
  actor_employee_id?: string
  target_name?: string
  target_employee_id?: string
}

const ACTION_MAP: Record<string, string> = {
  USER_PROFILE_IMAGE_UPDATE: 'Đổi ảnh đại diện / ảnh bìa',
  USER_PROFILE_IMAGE_DELETE: 'Gỡ ảnh đại diện / ảnh bìa',
  UPDATE_SETTINGS: 'Cập nhật cấu hình hệ thống',
  SETTINGS_UPDATE: 'Cập nhật cấu hình hệ thống',
  USER_ROLES_UPDATE: 'Phân quyền vai trò',
  API_CONSOLE_EXECUTE: 'Kiểm thử API Console',
  APPROVAL_REVIEW: 'Xét duyệt đề xuất',
  CLUB_CREATED_FROM_APPROVAL: 'Thành lập CLB từ đề xuất',
  CLUB_LEADER_CREATE_SESSION: 'Tạo buổi tập CLB',
  CLUB_LEADER_DELETE_SESSION: 'Xóa lịch sinh hoạt CLB',
  EVENT_CREATE: 'Tạo sự kiện mới',
  EVENT_UPDATE: 'Cập nhật sự kiện',
  EVENT_CHECKIN: 'Xác thực Check-in',
  MHC_ASSIGN_CLUB: 'Phân CLB rèn luyện',
  CLUB_JOIN_REQUEST: 'Gửi yêu cầu gia nhập CLB',
  CLUB_JOIN_APPROVE: 'Duyệt thành viên vào CLB',
  CLUB_JOIN_REJECT: 'Từ chối yêu cầu vào CLB',
  CLUB_MEMBER_ROLE_UPDATE: 'Cập nhật Ban chủ nhiệm CLB',
  CLUB_UPDATE_BRANDING: 'Cập nhật ảnh bìa / logo CLB',
  CLUB_VISIBILITY_UPDATE: 'Đổi chế độ Công khai / Riêng tư CLB',
  CLUB_MEMBER_ADD: 'Thêm thành viên vào CLB',
  CLUB_INVITE_LINK_GENERATE: 'Tạo / Đổi link mời CLB',
  CLUB_JOIN_VIA_INVITE: 'Tham gia CLB qua link mời',
  AUTH_LOGIN_SUCCESS: 'Đăng nhập hệ thống thành công',
  AUTH_LOGIN_FAILED: 'Đăng nhập thất bại',
  ADMIN_MANUAL_BACKUP: 'Sao lưu CSDL thủ công (ISO)',
}

const ROLE_NAME_VI: Record<string, string> = {
  EMPLOYEE: 'Nhân viên',
  CLUB_LEADER: 'Trưởng CLB',
  HR: 'Nhân sự (HR)',
  ADMIN: 'Quản trị viên (Admin)',
  MHC_MANAGER: 'Quản lý Hội MHC',
}

export function formatAuditEntry(log: AuditLogItem): { actionLabel: string; detailText: string } {
  let actionLabel = ACTION_MAP[log.action] || 'Hoạt động quản trị'
  let detailText = log.detail || 'Thao tác quản trị hoàn tất.'

  if (log.detail && (log.detail.trim().startsWith('{') || log.detail.trim().startsWith('['))) {
    try {
      const parsed = JSON.parse(log.detail) as Record<string, unknown>
      
      switch (log.action) {
        case 'USER_PROFILE_IMAGE_UPDATE': {
          const kind = parsed.imageKind === 'avatar' ? 'ảnh đại diện' : 'ảnh bìa'
          detailText = `Cập nhật ${kind} thành công.`
          break
        }
        case 'USER_PROFILE_IMAGE_DELETE': {
          const kind = parsed.imageKind === 'avatar' ? 'ảnh đại diện' : 'ảnh bìa'
          detailText = `Gỡ bỏ ${kind} về mặc định.`
          break
        }
        case 'USER_ROLES_UPDATE': {
          const before = Array.isArray(parsed.before)
            ? (parsed.before as string[]).map((r) => ROLE_NAME_VI[r] || r).join(', ')
            : 'Nhân viên'
          const after = Array.isArray(parsed.after)
            ? (parsed.after as string[]).map((r) => ROLE_NAME_VI[r] || r).join(', ')
            : 'Nhân viên'
          const targetName = log.target_name || (parsed.fullName as string) || ''
          const targetEmpId = log.target_employee_id || (parsed.employeeId as string) || ''
          const targetStr = targetName ? `${targetName}${targetEmpId ? ` (${targetEmpId})` : ''}: ` : ''
          detailText = `${targetStr}[${before}] → [${after}].`
          break
        }
        case 'UPDATE_SETTINGS':
        case 'SETTINGS_UPDATE': {
          detailText = 'Lưu thông tin tổ chức, kênh hỗ trợ Helpdesk 8888 và cấu hình phê duyệt.'
          break
        }
        case 'API_CONSOLE_EXECUTE': {
          const method = (parsed.method as string) || 'GET'
          const path = (parsed.path as string) || ''
          const status = parsed.status ? ` (HTTP ${parsed.status})` : ''
          const duration = parsed.durationMs ? ` · ${parsed.durationMs}ms` : ''
          detailText = `Gửi request ${method} ${path}${status}${duration}`
          break
        }
        case 'APPROVAL_REVIEW': {
          const decision = parsed.decision === 'APPROVED' ? 'Chấp thuận' : 'Từ chối'
          const notes = parsed.notes ? ` · Ghi chú: "${parsed.notes}"` : ''
          detailText = `${decision} đề xuất thành lập câu lạc bộ${notes}`
          break
        }
        case 'CLUB_CREATED_FROM_APPROVAL': {
          const name = (parsed.name as string) || 'câu lạc bộ mới'
          detailText = `Chấp thuận đề xuất và khởi tạo thành công ${name}.`
          break
        }
        case 'CLUB_LEADER_CREATE_SESSION': {
          detailText = 'Tạo lịch sinh hoạt rèn luyện định kỳ mới cho câu lạc bộ.'
          break
        }
        case 'CLUB_LEADER_DELETE_SESSION': {
          const title = (parsed.title as string) || 'buổi sinh hoạt'
          detailText = `Xóa lịch sinh hoạt "${title}" của câu lạc bộ.`
          break
        }
        case 'CLUB_JOIN_REQUEST': {
          const clubName = (parsed.clubName as string) || 'câu lạc bộ'
          detailText = `Gửi đơn xin tham gia ${clubName}.`
          break
        }
        case 'CLUB_JOIN_APPROVE': {
          detailText = 'Chấp nhận yêu cầu gia nhập câu lạc bộ.'
          break
        }
        case 'CLUB_JOIN_REJECT': {
          const note = parsed.reviewNote ? ` · Lý do: "${parsed.reviewNote}"` : ''
          detailText = `Từ chối yêu cầu gia nhập câu lạc bộ${note}.`
          break
        }
        case 'CLUB_MEMBER_ROLE_UPDATE': {
          const targetName = (parsed.targetName as string) || 'thành viên'
          const nextRole = parsed.clubRole === 'DEPUTY' ? 'Phó CLB' : 'Thành viên'
          detailText = `Cập nhật vai trò của ${targetName} thành ${nextRole}.`
          break
        }
        case 'CLUB_UPDATE_BRANDING': {
          const clubName = (parsed.clubName as string) || 'câu lạc bộ'
          detailText = `Cập nhật ảnh bìa / logo cho ${clubName}.`
          break
        }
        case 'CLUB_VISIBILITY_UPDATE': {
          const clubName = (parsed.clubName as string) || 'câu lạc bộ'
          const mode = parsed.visibility === 'PRIVATE' ? 'Riêng tư (nội bộ nhóm)' : 'Công khai'
          detailText = `Chuyển ${clubName} sang chế độ ${mode}.`
          break
        }
        case 'CLUB_MEMBER_ADD': {
          const clubName = (parsed.clubName as string) || 'câu lạc bộ'
          const targetName = (parsed.targetName as string) || 'nhân viên'
          detailText = `Mời và thêm ${targetName} vào ${clubName}.`
          break
        }
        case 'CLUB_INVITE_LINK_GENERATE': {
          const clubName = (parsed.clubName as string) || 'câu lạc bộ'
          detailText = `Tạo mới link mời tham gia cho ${clubName}.`
          break
        }
        case 'CLUB_JOIN_VIA_INVITE': {
          const clubName = (parsed.clubName as string) || 'câu lạc bộ'
          detailText = `Tham gia ${clubName} thông qua link mời.`
          break
        }
        case 'AUTH_LOGIN_SUCCESS': {
          const emp = (parsed.employeeCode as string) || ''
          const ip = (parsed.ip as string) || ''
          detailText = `Xác thực thành công tài khoản ${emp}${ip ? ` từ IP ${ip}` : ''}.`
          break
        }
        case 'AUTH_LOGIN_FAILED': {
          const emp = (parsed.employeeCode as string) || ''
          const ip = (parsed.ip as string) || ''
          detailText = `Đăng nhập thất bại tài khoản ${emp}${ip ? ` từ IP ${ip}` : ''}.`
          break
        }
        case 'ADMIN_MANUAL_BACKUP': {
          const file = (parsed.filename as string) || 'mylan-connect.sqlite'
          detailText = `Tạo bản sao lưu CSDL an toàn: ${file}.`
          break
        }
        default: {
          // General friendly fallback: never return raw JSON
          if (parsed.message && typeof parsed.message === 'string') {
            detailText = parsed.message
          } else if (parsed.name && typeof parsed.name === 'string') {
            detailText = `Thao tác trên đối tượng: ${parsed.name}`
          } else if (parsed.title && typeof parsed.title === 'string') {
            detailText = `Thao tác trên: ${parsed.title}`
          } else {
            detailText = 'Thao tác hệ thống đã được thực thi và ghi nhận an toàn.'
          }
        }
      }
    } catch {
      // If parsing fails, ensure it's not looking like raw brackets
      detailText = detailText.replace(/[{}[\]"]/g, ' ').trim() || 'Thao tác hệ thống.'
    }
  }

  return { actionLabel, detailText }
}
