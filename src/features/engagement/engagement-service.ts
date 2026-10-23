import type {
  Appreciation,
  EmployeeNotification,
  NotificationCategory,
  SendAppreciationInput,
} from '@/features/engagement/engagement-types'
import { apiRequest, isApiMode } from '@/lib/api-client'

const APPRECIATION_KEY = 'mylan-connect:appreciations:v1'
const NOTIFICATION_KEY = 'mylan-connect:notifications:v1'

const APPRECIATION_SEED: Appreciation[] = [
  {
    id: 'thanks-1',
    fromName: 'Chú Ba Tám',
    toEmployeeId: 'ML-2022-084',
    toName: 'Nguyễn Minh Anh',
    message:
      'Cảm ơn cháu Minh Anh đã luôn chủ động hỗ trợ truyền thông và mang đến nguồn năng lượng tích cực cho mọi người.',
    value: 'Tận tâm & Sáng tạo',
    createdAt: '2026-09-20T09:00:00+07:00',
  },
  {
    id: 'thanks-2',
    fromName: 'Trần Quốc Bảo',
    toEmployeeId: 'ML-2022-084',
    toName: 'Nguyễn Minh Anh',
    message:
      'Thiết kế giao diện trực quan giúp đội dự án thống nhất rất nhanh. Cảm ơn bạn đã lắng nghe và đồng hành.',
    value: 'Sáng tạo bứt phá',
    createdAt: '2026-09-16T14:30:00+07:00',
  },
  {
    id: 'thanks-3',
    fromName: 'Lan Chi',
    toEmployeeId: 'ML-2022-084',
    toName: 'Nguyễn Minh Anh',
    message: 'Cảm ơn Anh luôn hỗ trợ những thành viên mới và chia sẻ kiến thức rất chân thành.',
    value: 'Truyền cảm hứng',
    createdAt: '2026-09-10T11:00:00+07:00',
  },
]

const NOTIFICATION_SEED: EmployeeNotification[] = [
  {
    id: 'notification-1',
    category: 'APPRECIATION',
    title: 'Đặng Quốc Bảo đã gửi lời cảm ơn bạn',
    description:
      'Cảm ơn bạn đã thức trắng đêm hỗ trợ đội truyền thông xuất dữ liệu kỹ thuật kịp tiến độ.',
    createdAt: '2026-09-24T10:45:00+07:00',
    href: '/profile#appreciations',
    actionLabel: 'Xem lời cảm ơn',
    read: false,
  },
  {
    id: 'notification-2',
    category: 'EVENT',
    title: 'Nhắc nhở: Họp trù bị Ngày hội Hiến máu',
    description: 'Bắt đầu lúc 15:00 tại Phòng Edison và trực tuyến qua MS Teams.',
    createdAt: '2026-09-24T10:15:00+07:00',
    href: '/events/ngay-hoi-hien-mau-2026',
    actionLabel: 'Xem chi tiết',
    read: false,
  },
  {
    id: 'notification-3',
    category: 'CLUB',
    title: 'Lời mời tham gia sinh hoạt CLB AI & Automation',
    description:
      'Chủ đề: Ứng dụng LLM trong tối ưu sản xuất. Sinh hoạt lúc 16:30 thứ Năm tuần này.',
    createdAt: '2026-09-24T08:00:00+07:00',
    href: '/clubs/toastmasters',
    actionLabel: 'Xem câu lạc bộ',
    read: false,
  },
  {
    id: 'notification-4',
    category: 'EVENT',
    title: 'Thay đổi sân thi đấu Giải Cầu lông 2026',
    description: 'Vòng loại bảng C chuyển sang Sân Đa năng A2 để nâng cấp mặt thảm thi đấu.',
    createdAt: '2026-09-21T14:20:00+07:00',
    href: '/events/giai-cau-long-my-lan-open-2026',
    actionLabel: 'Xem lịch thi đấu',
    read: true,
  },
  {
    id: 'notification-5',
    category: 'COMMUNITY',
    title: 'Kỷ niệm mới: Phóng sự Rừng ngập mặn Duyên Hải',
    description:
      '24 bức ảnh mới và câu chuyện trồng cây phủ xanh của CBNV Mỹ Lan vừa được lưu trữ.',
    createdAt: '2026-09-19T09:00:00+07:00',
    href: '/community',
    actionLabel: 'Xem bài viết',
    read: true,
  },
  {
    id: 'notification-6',
    category: 'SYSTEM',
    title: 'Bình chọn Gương mặt Mỹ Lan tiêu biểu Q3',
    description: 'Cổng bình chọn trực tuyến mở đến hết ngày 31/10 cho toàn thể cán bộ nhân viên.',
    createdAt: '2026-09-17T08:00:00+07:00',
    href: '/community',
    actionLabel: 'Xem chương trình',
    read: true,
  },
]

function load<T>(key: string, seed: T[]): T[] {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T[]) : structuredClone(seed)
  } catch {
    return structuredClone(seed)
  }
}

function delay(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 100))
}

const mockEngagementService = {
  async getAppreciations(employeeId: string): Promise<Appreciation[]> {
    await delay()
    return load(APPRECIATION_KEY, APPRECIATION_SEED)
      .filter((item) => item.toEmployeeId === employeeId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  },
  async sendAppreciation(input: SendAppreciationInput): Promise<Appreciation> {
    await delay()
    const item: Appreciation = {
      ...input,
      id: `thanks-${Date.now()}`,
      createdAt: new Date().toISOString(),
    }
    const appreciations = load(APPRECIATION_KEY, APPRECIATION_SEED)
    localStorage.setItem(APPRECIATION_KEY, JSON.stringify([item, ...appreciations]))
    const notifications = load(NOTIFICATION_KEY, NOTIFICATION_SEED)
    const notification: EmployeeNotification = {
      id: `notification-${Date.now()}`,
      category: 'APPRECIATION',
      title: `${input.fromName} đã gửi lời cảm ơn`,
      description: input.message,
      createdAt: item.createdAt,
      href: '/profile#appreciations',
      actionLabel: 'Xem lời cảm ơn',
      read: false,
    }
    localStorage.setItem(NOTIFICATION_KEY, JSON.stringify([notification, ...notifications]))
    return item
  },
  async getNotifications(
    category?: NotificationCategory | 'UNREAD',
  ): Promise<EmployeeNotification[]> {
    await delay()
    const items = load(NOTIFICATION_KEY, NOTIFICATION_SEED).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    )
    if (category === 'UNREAD') return items.filter((item) => !item.read)
    return category ? items.filter((item) => item.category === category) : items
  },
  async markRead(id: string): Promise<void> {
    await delay()
    const items = load(NOTIFICATION_KEY, NOTIFICATION_SEED).map((item) =>
      item.id === id ? { ...item, read: true } : item,
    )
    localStorage.setItem(NOTIFICATION_KEY, JSON.stringify(items))
  },
  async markAllRead(): Promise<void> {
    await delay()
    const items = load(NOTIFICATION_KEY, NOTIFICATION_SEED).map((item) => ({ ...item, read: true }))
    localStorage.setItem(NOTIFICATION_KEY, JSON.stringify(items))
  },
}

interface ApiAppreciation {
  id: string
  from_name: string
  to_employee_id: string
  to_name: string
  message: string
  value: string
  created_at: string
}
interface ApiNotification {
  id: string
  category: NotificationCategory
  title: string
  description: string
  created_at: string
  href: string
  action_label: string
  is_read: number
}
const apiEngagementService = {
  async getAppreciations(employeeId: string): Promise<Appreciation[]> {
    const response = await apiRequest<{ data: ApiAppreciation[] }>(`/appreciations/${employeeId}`)
    return response.data.map((item) => ({
      id: item.id,
      fromName: item.from_name,
      toEmployeeId: item.to_employee_id,
      toName: item.to_name,
      message: item.message,
      value: item.value,
      createdAt: item.created_at,
    }))
  },
  async sendAppreciation(input: SendAppreciationInput): Promise<Appreciation> {
    const response = await apiRequest<{ data: Appreciation }>('/appreciations', {
      method: 'POST',
      body: JSON.stringify(input),
    })
    return response.data
  },
  async getNotifications(
    category?: NotificationCategory | 'UNREAD',
  ): Promise<EmployeeNotification[]> {
    const response = await apiRequest<{ data: ApiNotification[] }>('/notifications')
    const items = response.data.map((item) => ({
      id: item.id,
      category: item.category,
      title: item.title,
      description: item.description,
      createdAt: item.created_at,
      href: item.href,
      actionLabel: item.action_label,
      read: Boolean(item.is_read),
    }))
    if (category === 'UNREAD') return items.filter((item) => !item.read)
    return category ? items.filter((item) => item.category === category) : items
  },
  async markRead(id: string): Promise<void> {
    await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' })
  },
  async markAllRead(): Promise<void> {
    await apiRequest('/notifications/read-all', { method: 'PATCH' })
  },
}

export const engagementService = isApiMode() ? apiEngagementService : mockEngagementService

export function clearEngagementStorage(): void {
  localStorage.removeItem(APPRECIATION_KEY)
  localStorage.removeItem(NOTIFICATION_KEY)
}
