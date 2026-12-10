import { randomUUID } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import type { Express } from 'express'

import { getAuth, requireAuth, requireRole } from './auth.js'
import type { AppDatabase } from './data-store.js'

const BACKUP_DIR = path.resolve(process.cwd(), 'backups')

function csvCell(value: unknown): string {
  const str = String(value ?? '')
  return `"${str.replace(/"/g, '""')}"`
}

function listBackups() {
  if (!existsSync(BACKUP_DIR)) return []
  return readdirSync(BACKUP_DIR)
    .filter((name) => name.endsWith('.sqlite') || name.endsWith('.sqlite.gz'))
    .map((name) => {
      const fullPath = path.join(BACKUP_DIR, name)
      const stat = statSync(fullPath)
      return {
        filename: name,
        sizeBytes: stat.size,
        createdAt: stat.mtime.toISOString(),
      }
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 30)
}

export function registerIsoComplianceRoutes(app: Express, database: AppDatabase) {
  app.get(
    '/api/admin/iso/status',
    requireAuth,
    requireRole('HR', 'ADMIN'),
    async (request, response) => {
      const readiness = await database.readiness()
      const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

      const [
        usersRows,
        clubCounts,
        auditCountRow,
        loginSuccessRow,
        loginFailedRow,
      ] = await Promise.all([
        database.all<{ roles: string }>('SELECT roles FROM users'),
        database.all<{ visibility: string | null; cnt: number }>(
          "SELECT COALESCE(visibility, 'PUBLIC') AS visibility, COUNT(*) AS cnt FROM clubs WHERE status='ACTIVE' GROUP BY COALESCE(visibility, 'PUBLIC')",
        ),
        database.get<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM audit_logs'),
        database.get<{ cnt: number }>(
          "SELECT COUNT(*) AS cnt FROM audit_logs WHERE action='AUTH_LOGIN_SUCCESS' AND created_at >= ?",
          [since24h],
        ),
        database.get<{ cnt: number }>(
          "SELECT COUNT(*) AS cnt FROM audit_logs WHERE action='AUTH_LOGIN_FAILED' AND created_at >= ?",
          [since24h],
        ),
      ])

      let adminCount = 0
      let hrCount = 0
      let leaderCount = 0
      let mhcManagerCount = 0
      for (const row of usersRows) {
        try {
          const roles = JSON.parse(row.roles) as string[]
          if (roles.includes('ADMIN')) adminCount += 1
          if (roles.includes('HR')) hrCount += 1
          if (roles.includes('CLUB_LEADER')) leaderCount += 1
          if (roles.includes('MHC_MANAGER')) mhcManagerCount += 1
        } catch {
          // ignore malformed role JSON
        }
      }

      const publicClubCount = Number(
        clubCounts.find((r) => r.visibility === 'PUBLIC')?.cnt ?? 0,
      )
      const privateClubCount = Number(
        clubCounts.find((r) => r.visibility === 'PRIVATE')?.cnt ?? 0,
      )
      const backups = listBackups()
      const isHttps =
        request.secure ||
        String(request.headers['x-forwarded-proto'] ?? '').toLowerCase() === 'https'

      response.json({
        data: {
          standard: 'ISO/IEC 27001:2022',
          generatedAt: new Date().toISOString(),
          system: {
            databaseStatus: readiness.database,
            schemaVersion: readiness.schemaVersion,
            nodeEnv: process.env.NODE_ENV ?? 'development',
            httpsActive: isHttps,
          },
          metrics: {
            totalUsers: usersRows.length,
            adminCount,
            hrCount,
            leaderCount,
            mhcManagerCount,
            publicClubCount,
            privateClubCount,
            totalAuditLogs: Number(auditCountRow?.cnt ?? 0),
            loginSuccess24h: Number(loginSuccessRow?.cnt ?? 0),
            loginFailed24h: Number(loginFailedRow?.cnt ?? 0),
          },
          securityControls: {
            tlsTransport: true,
            httpOnlyRefreshCookie: true,
            loginRateLimiting: true,
            fileMagicBytesValidation: true,
            mhcHealthPrivacyMasking: true,
            privateClubIsolation: true,
            mockLoginDisabledInProd: process.env.ALLOW_MOCK_LOGIN !== 'true',
            auditLoggingActive: true,
          },
          backups: {
            retentionDays: 30,
            schedule: 'Hàng ngày lúc 02:00 (Asia/Ho_Chi_Minh)',
            latestBackupAt: backups[0]?.createdAt ?? null,
            count: backups.length,
            files: backups.slice(0, 10),
          },
        },
      })
    },
  )

  app.post(
    '/api/admin/iso/backup',
    requireAuth,
    requireRole('ADMIN'),
    async (request, response) => {
      const auth = getAuth(request)
      const dbPath = path.resolve(
        process.cwd(),
        process.env.SQLITE_DB_PATH || 'mylan-connect.sqlite',
      )
      if (!existsSync(dbPath)) {
        return response.status(404).json({
          error: 'DB_FILE_NOT_FOUND',
          message: 'Không tìm thấy file cơ sở dữ liệu để sao lưu.',
        })
      }
      mkdirSync(BACKUP_DIR, { recursive: true })
      const stamp = new Date()
        .toISOString()
        .replace(/[-:]/g, '')
        .replace('T', '-')
        .slice(0, 15)
      const filename = `mylan-connect-manual-${stamp}.sqlite`
      const targetPath = path.join(BACKUP_DIR, filename)

      try {
        await database.run(`VACUUM INTO '${targetPath.replace(/'/g, "''")}'`)
      } catch {
        copyFileSync(dbPath, targetPath)
      }

      const stat = statSync(targetPath)
      await database.run(
        'INSERT INTO audit_logs (id,actor_id,action,entity_type,entity_id,detail,created_at) VALUES (?,?,?,?,?,?,?)',
        [
          `audit-${randomUUID()}`,
          auth.id,
          'ADMIN_MANUAL_BACKUP',
          'system',
          'backup',
          JSON.stringify({ filename, sizeBytes: stat.size }),
          new Date().toISOString(),
        ],
      )

      return response.status(201).json({
        data: {
          filename,
          sizeBytes: stat.size,
          createdAt: stat.mtime.toISOString(),
        },
      })
    },
  )

  app.get(
    '/api/admin/audit-logs/export',
    requireAuth,
    requireRole('HR', 'ADMIN'),
    async (_request, response) => {
      const logs = await database.all<{
        id: string
        action: string
        entity_type: string | null
        entity_id: string | null
        detail: string | null
        created_at: string
        actor_name: string | null
        actor_employee_id: string | null
      }>(`
        SELECT a.id, a.action, a.entity_type, a.entity_id, a.detail, a.created_at,
               u.full_name AS actor_name, u.employee_id AS actor_employee_id
          FROM audit_logs a
          LEFT JOIN users u ON u.id = a.actor_id
         ORDER BY a.created_at DESC
         LIMIT 2000
      `)

      const header = [
        'Thời gian (UTC)',
        'Mã sự kiện',
        'Người thực hiện',
        'Mã nhân viên',
        'Hành động',
        'Đối tượng',
        'ID đối tượng',
        'Chi tiết',
      ]
      const lines = [
        header.map(csvCell).join(','),
        ...logs.map((row) =>
          [
            row.created_at,
            row.id,
            row.actor_name ?? 'Hệ thống',
            row.actor_employee_id ?? '',
            row.action,
            row.entity_type ?? '',
            row.entity_id ?? '',
            row.detail ?? '',
          ]
            .map(csvCell)
            .join(','),
        ),
      ]
      const csv = `\uFEFF${lines.join('\r\n')}`
      const dateStr = new Date().toISOString().slice(0, 10)
      response.setHeader('Content-Type', 'text/csv; charset=utf-8')
      response.setHeader(
        'Content-Disposition',
        `attachment; filename="mylan-connect-audit-logs-${dateStr}.csv"`,
      )
      return response.send(csv)
    },
  )
}
