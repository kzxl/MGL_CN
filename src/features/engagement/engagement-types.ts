export interface Appreciation {
  id: string
  fromName: string
  toEmployeeId: string
  toName: string
  message: string
  value: string
  createdAt: string
}

export type NotificationCategory =
  'APPRECIATION' | 'EVENT' | 'CLUB' | 'COMMUNITY' | 'MHC' | 'SYSTEM'

export interface EmployeeNotification {
  id: string
  category: NotificationCategory
  title: string
  description: string
  createdAt: string
  href: string
  actionLabel: string
  read: boolean
}

export interface SendAppreciationInput {
  fromName: string
  toEmployeeId: string
  toName: string
  message: string
  value: string
}
