// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { createDatabase } from './db.js'
import { upsertMlgDirectoryRecords } from './mlg-directory.js'

describe('Import danh bạ MLG', () => {
  it('thêm nhân viên mới, cập nhật người đã có và giữ role/avatar thật', async () => {
    const database = createDatabase({ seed: false })
    await database.run(
      `INSERT INTO users
         (id,employee_id,full_name,email,department,job_title,site,roles,password_hash,completed_onboarding,
          avatar_url,avatar_source)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        'mlg-mlg00001',
        'MLG00001',
        'Tên cũ',
        'mlg00001@mylan.local',
        'Phòng cũ',
        'Chức vụ cũ',
        'MLG',
        JSON.stringify(['EMPLOYEE', 'HR']),
        'external:mlgauth',
        1,
        '/uploads/custom-avatar.webp',
        'CUSTOM',
      ],
    )

    const result = await upsertMlgDirectoryRecords(database, [
      {
        employeeCode: 'MLG00001',
        fullName: 'Tên mới',
        department: 'Phòng mới',
        jobTitle: 'Chức vụ mới',
        company: 'MLG',
        mlgEmployeeId: 1,
      },
      {
        employeeCode: 'MLG00002',
        fullName: 'Nhân viên mới',
        department: 'Phòng ban mới',
        jobTitle: 'Nhân viên',
        company: 'MLG',
        mlgEmployeeId: 2,
      },
    ])

    expect(result).toEqual({ inserted: 1, updated: 1 })

    const existing = await database.get<{
      full_name: string
      department: string
      roles: string
      avatar_url: string
      avatar_source: string
      completed_onboarding: number
    }>(
      'SELECT full_name,department,roles,avatar_url,avatar_source,completed_onboarding FROM users WHERE id=?',
      ['mlg-mlg00001'],
    )
    expect(existing).toMatchObject({
      full_name: 'Tên mới',
      department: 'Phòng mới',
      roles: JSON.stringify(['EMPLOYEE', 'HR']),
      avatar_url: '/uploads/custom-avatar.webp',
      avatar_source: 'CUSTOM',
      completed_onboarding: 1,
    })

    const created = await database.get<{
      full_name: string
      roles: string
      completed_onboarding: number
      password_hash: string
    }>('SELECT full_name,roles,completed_onboarding,password_hash FROM users WHERE employee_id=?', [
      'MLG00002',
    ])
    expect(created).toMatchObject({
      full_name: 'Nhân viên mới',
      roles: JSON.stringify(['EMPLOYEE']),
      completed_onboarding: 0,
      password_hash: 'external:mlg-directory',
    })
    expect(
      await database.get<{ count: number }>('SELECT COUNT(*) AS count FROM mlg_sync_map'),
    ).toEqual({ count: 2 })
    await database.close()
  })
})
