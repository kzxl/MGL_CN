/**
 * Điểm gắn kết được tính từ hoạt động thật của từng tài khoản.
 * Không dùng điểm khởi tạo cố định để tài khoản mới không có sẵn thành tích ảo.
 */
export const ENGAGEMENT_POINT_VALUES = {
  event: 20,
  club: 10,
  appreciation: 5,
} as const

const LEVEL_SIZE = 100

export interface EngagementPointInput {
  activeEvents: number
  joinedClubs: number
  appreciations: number
}

export interface EngagementLevel {
  level: number
  progress: number
  toNext: number
}

export function computeEngagementPoints({
  activeEvents,
  joinedClubs,
  appreciations,
}: EngagementPointInput): number {
  return (
    Math.max(0, activeEvents) * ENGAGEMENT_POINT_VALUES.event +
    Math.max(0, joinedClubs) * ENGAGEMENT_POINT_VALUES.club +
    Math.max(0, appreciations) * ENGAGEMENT_POINT_VALUES.appreciation
  )
}

export function engagementLevel(points: number): EngagementLevel {
  const safe = Math.max(0, Math.floor(points))
  const progress = safe % LEVEL_SIZE
  return {
    level: Math.floor(safe / LEVEL_SIZE) + 1,
    progress,
    toNext: progress === 0 ? LEVEL_SIZE : LEVEL_SIZE - progress,
  }
}
