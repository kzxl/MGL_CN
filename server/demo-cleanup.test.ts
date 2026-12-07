// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { createDatabase } from './db.js'
import { cleanDemoData, DEMO_USER_IDS } from './demo-cleanup.js'

describe('Dọn dữ liệu demo', () => {
  it('xóa toàn bộ seed/demo nhưng giữ tài khoản thật và cấu hình hệ thống', async () => {
    const database = createDatabase()
    await database.run(
      `INSERT INTO users
         (id,employee_id,full_name,email,department,job_title,site,roles,password_hash,completed_onboarding)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [
        'mlg-test-real',
        'MLG99999',
        'Nhân viên thật',
        'mlg99999@mylan.local',
        'Phòng thật',
        'Nhân viên',
        'MLG',
        JSON.stringify(['EMPLOYEE']),
        'external:mlgauth',
        1,
      ],
    )

    const result = await cleanDemoData(database)

    expect(result.deleted.users).toBe(DEMO_USER_IDS.length)
    expect(await database.get("SELECT id FROM users WHERE id='mlg-test-real'")).toBeDefined()
    for (const table of [
      'clubs',
      'events',
      'approvals',
      'community_posts',
      'notifications',
      'appreciations',
      'mhc_members',
      'mhc_meetings',
      'mhc_training_logs',
      'mhc_screening_records',
      'club_sessions',
      'session_attendance',
    ])
      expect(
        await database.get<{ count: number }>(`SELECT COUNT(*) AS count FROM ${table}`),
      ).toEqual({ count: 0 })
    expect(await database.get<{ count: number }>('SELECT COUNT(*) AS count FROM users')).toEqual({
      count: 1,
    })
    expect(await database.all('PRAGMA foreign_key_check')).toHaveLength(0)

    const second = await cleanDemoData(database)
    expect(second.deleted.users).toBe(0)
    expect(await database.get("SELECT id FROM users WHERE id='mlg-test-real'")).toBeDefined()
    await database.close()
  })
})
