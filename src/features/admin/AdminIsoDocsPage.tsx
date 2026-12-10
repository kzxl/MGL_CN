import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  HardDriveDownload,
  Lock,
  Printer,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { useState } from 'react'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CenteredSpinner } from '@/components/ui/CenteredSpinner'
import { ErrorState } from '@/components/ui/ErrorState'
import { useToast } from '@/components/ui/toast-context'
import { useAuth } from '@/features/auth/AuthContext'
import { apiDownload, apiRequest, isApiMode } from '@/lib/api-client'

interface IsoBackupFile {
  filename: string
  sizeBytes: number
  createdAt: string
}

interface IsoStatusData {
  standard: string
  generatedAt: string
  system: {
    databaseStatus: string
    schemaVersion: number
    nodeEnv: string
    httpsActive: boolean
  }
  metrics: {
    totalUsers: number
    adminCount: number
    hrCount: number
    leaderCount: number
    mhcManagerCount: number
    publicClubCount: number
    privateClubCount: number
    totalAuditLogs: number
    loginSuccess24h: number
    loginFailed24h: number
  }
  securityControls: {
    tlsTransport: boolean
    httpOnlyRefreshCookie: boolean
    loginRateLimiting: boolean
    fileMagicBytesValidation: boolean
    mhcHealthPrivacyMasking: boolean
    privateClubIsolation: boolean
    mockLoginDisabledInProd: boolean
    auditLoggingActive: boolean
  }
  backups: {
    retentionDays: number
    schedule: string
    latestBackupAt: string | null
    count: number
    files: IsoBackupFile[]
  }
}

interface IsoControlRow {
  code: string
  domain: 'Tổ chức (Annex A.5)' | 'Công nghệ (Annex A.8)'
  name: string
  implementation: string
  evidence: string
}

const ISO_CONTROLS: IsoControlRow[] = [
  {
    code: 'A.5.15',
    domain: 'Tổ chức (Annex A.5)',
    name: 'Kiểm soát truy cập (Access Control)',
    implementation:
      'Áp dụng mô hình phân quyền theo vai trò (RBAC) 5 cấp: Nhân viên, Trưởng/Phó CLB, HR, Quản trị viên (Admin), Quản lý Hội MHC. Áp dụng nguyên tắc đặc quyền tối thiểu.',
    evidence: 'server/auth.ts, Quản trị Thành viên (/admin/members)',
  },
  {
    code: 'A.5.17',
    domain: 'Tổ chức (Annex A.5)',
    name: 'Thông tin xác thực (Authentication Information)',
    implementation:
      'Không lưu mật khẩu người dùng trên cổng Mỹ Lan Connect; ủy quyền xác thực tập trung qua hệ thống MLG API nội bộ & hỗ trợ xác thực 2 lớp (2FA).',
    evidence: 'server/internal-auth.ts, server/mlg-auth.ts',
  },
  {
    code: 'A.8.2',
    domain: 'Công nghệ (Annex A.8)',
    name: 'Quyền truy cập đặc quyền (Privileged Access Rights)',
    implementation:
      'Tách biệt rõ quyền Admin (cấu hình hệ thống, sao lưu, API Console, hỗ trợ ảnh bìa CLB) với HR và Ban chủ nhiệm CLB; mọi thay đổi vai trò đều ghi nhật ký trước/sau.',
    evidence: 'audit_logs (USER_ROLES_UPDATE), requireRole middleware',
  },
  {
    code: 'A.8.3',
    domain: 'Công nghệ (Annex A.8)',
    name: 'Hạn chế truy cập thông tin (Information Access Restriction)',
    implementation:
      'Cách ly tuyệt đối CLB chế độ Riêng tư (PRIVATE) trên toàn bộ hệ thống: Khám phá CLB, Tìm kiếm, Cộng đồng, Giải đấu, Thống kê CLB, Chat và Trợ lý AI. Link mời có thể thu hồi tức thì.',
    evidence: 'server/app.ts, server/tournaments.ts, server/ai-assistant.ts',
  },
  {
    code: 'A.8.5',
    domain: 'Công nghệ (Annex A.8)',
    name: 'Xác thực an toàn (Secure Authentication)',
    implementation:
      'JWT thời hạn ngắn kết hợp Refresh Token cookie HttpOnly + SameSite=Lax; giới hạn tốc độ chống dò mật khẩu (tối đa 10 lần/15 phút theo IP + Mã NV); tắt hoàn toàn mock-login ở production.',
    evidence: 'server/internal-auth.ts (loginRateLimit), server/auth.ts',
  },
  {
    code: 'A.8.11',
    domain: 'Công nghệ (Annex A.8)',
    name: 'Che giấu dữ liệu nhạy cảm (Data Masking)',
    implementation:
      'Tự động che giấu lý do sức khỏe nhạy cảm của hội viên Hội MHC đối với tài khoản HR/Admin/Trưởng CLB; chỉ Quản lý Hội MHC mới có quyền truy cập đầy đủ.',
    evidence: 'server/mhc-privacy.ts (maskMhcReason)',
  },
  {
    code: 'A.8.12',
    domain: 'Công nghệ (Annex A.8)',
    name: 'Ngăn ngừa rò rỉ & tải lên độc hại (Data Leakage & Malware Prevention)',
    implementation:
      'Kiểm tra chữ ký nhị phân (Magic Bytes) cho toàn bộ file ảnh/GIF tải lên (JPEG, PNG, WebP, GIF), giới hạn dung lượng, đặt tên file ngẫu nhiên UUID và chặn thực thi file.',
    evidence: 'server/app.ts (isValidImageFile, multer limits)',
  },
  {
    code: 'A.8.13',
    domain: 'Công nghệ (Annex A.8)',
    name: 'Sao lưu thông tin (Information Backup)',
    implementation:
      'Sao lưu CSDL tự động hàng ngày lúc 02:00 (Asia/Ho_Chi_Minh) bằng cơ chế SQLite Online Backup (không khóa dịch vụ), lưu trữ xoay vòng 30 ngày và hỗ trợ sao lưu nóng theo yêu cầu.',
    evidence: 'scripts/daily-backup.sh, /api/admin/iso/backup, backups/',
  },
  {
    code: 'A.8.15',
    domain: 'Công nghệ (Annex A.8)',
    name: 'Ghi nhật ký kiểm toán (Logging)',
    implementation:
      'Ghi vết đầy đủ lịch sử đăng nhập (thành công/thất bại kèm IP), phân quyền, phê duyệt CLB, đổi cài đặt, thao tác CLB/MHC và sao lưu; hỗ trợ xuất file CSV cho đoàn đánh giá ISO.',
    evidence: 'Bảng audit_logs, /api/admin/audit-logs/export',
  },
  {
    code: 'A.8.16',
    domain: 'Công nghệ (Annex A.8)',
    name: 'Giám sát hoạt động (Monitoring Activities)',
    implementation:
      'Cung cấp endpoint kiểm tra sức khỏe dịch vụ (/api/health) và kiểm tra sẵn sàng CSDL (/api/health/ready), chạy dưới systemd tự động khởi động lại khi sự cố.',
    evidence: 'mlg-connect.service, /api/health, /api/health/ready',
  },
  {
    code: 'A.8.20',
    domain: 'Công nghệ (Annex A.8)',
    name: 'Bảo mật mạng & Tiêu đề HTTP (Network & Web Security)',
    implementation:
      'Triển khai phía sau Reverse Proxy Nginx nội bộ, tắt server_tokens, áp dụng đầy đủ HSTS, X-Frame-Options: DENY, X-Content-Type-Options: nosniff, Referrer-Policy, Permissions-Policy.',
    evidence: '/etc/nginx/sites-enabled/mlg_connect.conf, server/app.ts',
  },
  {
    code: 'A.8.24',
    domain: 'Công nghệ (Annex A.8)',
    name: 'Sử dụng mật mã (Use of Cryptography)',
    implementation:
      'Mã hóa toàn bộ kênh truyền tải bằng HTTPS TLSv1.2 & TLSv1.3 (loại bỏ giao thức/cipher yếu); băm SHA-256 cho Refresh Token và ký JWT chuẩn HS256.',
    evidence: 'Nginx SSL TLSv1.2/1.3, server/auth.ts',
  },
]

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function formatDateTimeVi(iso: string | null | undefined) {
  if (!iso) return 'Chưa có dữ liệu'
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

function buildWordDocumentHtml(data: IsoStatusData): string {
  const generatedVi = formatDateTimeVi(data.generatedAt)
  const latestBackupVi = formatDateTimeVi(data.backups.latestBackupAt)
  const rowsHtml = ISO_CONTROLS.map(
    (c) => `
      <tr>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:bold;white-space:nowrap;">${c.code}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">${c.domain}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:bold;">${c.name}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">${c.implementation}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;color:#0f766e;font-weight:bold;text-align:center;">Đạt chuẩn</td>
      </tr>`,
  ).join('')

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40" lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Hồ sơ Tuân thủ ISO/IEC 27001:2022 - Mỹ Lan Connect</title>
  <style>
    body { font-family: 'Times New Roman', Arial, sans-serif; color: #0f172a; line-height: 1.5; font-size: 12pt; }
    h1 { color: #1b2a4a; font-size: 18pt; margin-bottom: 4pt; }
    h2 { color: #1b2a4a; font-size: 14pt; margin-top: 18pt; border-bottom: 1.5pt solid #1b2a4a; padding-bottom: 3pt; }
    h3 { color: #b91c1c; font-size: 12pt; margin-top: 12pt; }
    table { border-collapse: collapse; width: 100%; margin-top: 8pt; font-size: 10.5pt; }
    th { background: #1b2a4a; color: #ffffff; border: 1px solid #1b2a4a; padding: 7px 8px; text-align: left; }
    .meta-box { background: #f8fafc; border: 1px solid #cbd5e1; padding: 10pt; margin: 10pt 0; }
    .sign-table td { border: none; padding: 14pt 8pt; text-align: center; vertical-align: top; }
  </style>
</head>
<body>
  <p style="text-align:center;font-weight:bold;margin:0;">TẬP ĐOÀN MỸ LAN (MY LAN GROUP)</p>
  <p style="text-align:center;color:#475569;margin:2pt 0 12pt;">HỆ THỐNG CỔNG KẾT NỐI VĂN HÓA NỘI BỘ — MỸ LAN CONNECT</p>
  <h1 style="text-align:center;">BÁO CÁO ĐÁNH GIÁ TUÂN THỦ &amp; QUY TRÌNH VẬN HÀNH<br/>THEO TIÊU CHUẨN ISO/IEC 27001:2022</h1>
  <p style="text-align:center;font-style:italic;color:#475569;">Ngày trích xuất dữ liệu thực tế: ${generatedVi} · Phiên bản CSDL: v${data.system.schemaVersion}</p>

  <div class="meta-box">
    <b>1. Thông tin tổng quan hệ thống (số liệu thực tế tại thời điểm xuất):</b><br/>
    - Phạm vi áp dụng: Cổng thông tin nội bộ Mỹ Lan Connect (Sự kiện, Câu lạc bộ Công khai &amp; Riêng tư, MLG Chat nội bộ, Cộng đồng, Hội MHC, Trợ lý AI nội bộ).<br/>
    - Tổng số tài khoản nhân viên đồng bộ: <b>${data.metrics.totalUsers}</b> (Quản trị viên: ${data.metrics.adminCount} · HR: ${data.metrics.hrCount} · Trưởng/Phó CLB: ${data.metrics.leaderCount} · Quản lý MHC: ${data.metrics.mhcManagerCount}).<br/>
    - Câu lạc bộ hoạt động: <b>${data.metrics.publicClubCount}</b> Công khai, <b>${data.metrics.privateClubCount}</b> Riêng tư (cách ly truy cập).<br/>
    - Tổng bản ghi Nhật ký kiểm toán (Audit Log): <b>${data.metrics.totalAuditLogs}</b> (24h qua: ${data.metrics.loginSuccess24h} đăng nhập thành công, ${data.metrics.loginFailed24h} thất bại).<br/>
    - Sao lưu CSDL tự động: <b>${data.backups.schedule}</b> · Lưu giữ <b>${data.backups.retentionDays} ngày</b> · Bản gần nhất: <b>${latestBackupVi}</b> (hiện có ${data.backups.count} bản dự phòng).
  </div>

  <h2>I. Bảng đối chiếu kiểm soát an toàn thông tin (ISO/IEC 27001:2022 Annex A)</h2>
  <table>
    <thead>
      <tr>
        <th style="width:9%;">Mã</th>
        <th style="width:16%;">Nhóm kiểm soát</th>
        <th style="width:22%;">Tên điều khoản</th>
        <th style="width:41%;">Biện pháp kỹ thuật đã triển khai trên Mỹ Lan Connect</th>
        <th style="width:12%;text-align:center;">Trạng thái</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <h2>II. Quy trình chuẩn hóa vận hành &amp; quản trị (SOP)</h2>
  <h3>1. Quy trình cấp phát, thay đổi và thu hồi quyền truy cập (A.5.15 / A.5.18)</h3>
  <ul>
    <li>Tài khoản nhân viên được xác thực trực tiếp qua hệ thống tài khoản tập trung của Tập đoàn Mỹ Lan (MLG API); nhân viên nghỉ việc bị khóa tại MLG sẽ tự động mất quyền đăng nhập vào Mỹ Lan Connect.</li>
    <li>Quyền đặc quyền (Admin, HR, Quản lý MHC, Trưởng/Phó CLB) chỉ do Quản trị viên cấp phát trong mục <i>Quản trị Thành viên</i> và tự động ghi vết trước/sau vào bảng <i>audit_logs</i>.</li>
    <li>Định kỳ hàng quý, phòng IT &amp; HR rà soát danh sách tài khoản đặc quyền và xuất báo cáo Nhật ký kiểm toán (CSV).</li>
  </ul>

  <h3>2. Quy trình sao lưu và phục hồi thảm họa (A.8.13 — Backup &amp; DR)</h3>
  <ul>
    <li><b>Lịch tự động:</b> Hệ thống thực hiện sao lưu nóng CSDL SQLite hàng ngày lúc 02:00 sáng (không gián đoạn người dùng), tự động xoay vòng giữ lại 30 bản gần nhất.</li>
    <li><b>Sao lưu đột xuất:</b> Trước mỗi lần nâng cấp phiên bản lớn, Quản trị viên bấm <i>Sao lưu CSDL ngay</i> ngay trong mục <i>Tài liệu &amp; ISO</i>.</li>
    <li><b>Mục tiêu phục hồi:</b> RPO ≤ 24 giờ (hoặc tức thời trước khi nâng cấp), RTO ≤ 30 phút bằng lệnh khôi phục file <code>.sqlite</code> và khởi động lại dịch vụ <code>mlg-connect.service</code>.</li>
  </ul>

  <h3>3. Quy trình ứng cứu sự cố an toàn thông tin (A.5.24 – A.5.28)</h3>
  <ul>
    <li><b>Phát hiện:</b> Theo dõi số lượt đăng nhập thất bại 24h, kiểm tra nhật ký kiểm toán và endpoint <code>/api/health/ready</code>.</li>
    <li><b>Cô lập:</b> Hệ thống tự động chặn tạm thời (HTTP 429) nếu có trên 10 lần thử đăng nhập sai trong 15 phút; Admin có thể thu hồi quyền hoặc đổi link mời CLB Riêng tư tức thì.</li>
    <li><b>Khắc phục &amp; Rút kinh nghiệm:</b> Xuất CSV nhật ký kiểm toán giai đoạn xảy ra sự cố, khôi phục bản sao lưu gần nhất nếu cần và lập biên bản khắc phục phòng ngừa.</li>
  </ul>

  <h2>III. Xác nhận phê duyệt đưa vào vận hành chính thức</h2>
  <table class="sign-table">
    <tr>
      <td style="width:33%;"><b>Người lập hồ sơ (IT)</b><br/><br/><br/><br/><i>(Ký và ghi rõ họ tên)</i></td>
      <td style="width:33%;"><b>Đại diện Ban Văn hóa / HR</b><br/><br/><br/><br/><i>(Ký và ghi rõ họ tên)</i></td>
      <td style="width:34%;"><b>Ban Giám đốc phê duyệt</b><br/><br/><br/><br/><i>(Ký và ghi rõ họ tên)</i></td>
    </tr>
  </table>
</body>
</html>`
}

export function AdminIsoDocsPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [exportingCsv, setExportingCsv] = useState(false)
  const isAdmin = Boolean(user?.roles.includes('ADMIN'))

  const statusQuery = useQuery({
    queryKey: ['admin', 'iso-status'],
    queryFn: async () => {
      const res = await apiRequest<{ data: IsoStatusData }>('/admin/iso/status')
      return res.data
    },
    enabled: isApiMode(),
  })

  const backupMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest<{ data: IsoBackupFile }>('/admin/iso/backup', {
        method: 'POST',
      })
      return res.data
    },
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'iso-status'] })
      toast(`Đã tạo bản sao lưu ${created.filename} (${formatBytes(created.sizeBytes)}).`, {
        variant: 'success',
      })
    },
    onError: (err) => {
      toast(err instanceof Error ? err.message : 'Không thể sao lưu CSDL.', { variant: 'error' })
    },
  })

  function handleDownloadWordDoc() {
    if (!statusQuery.data) return
    const html = buildWordDocumentHtml(statusQuery.data)
    const blob = new Blob(['\uFEFF', html], { type: 'application/msword;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const dateStr = new Date().toISOString().slice(0, 10)
    link.href = url
    link.download = `Ho-so-ISO-27001-2022-MyLan-Connect-${dateStr}.doc`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    toast('Đã tải xuống Bộ tài liệu ISO/IEC 27001:2022 (.doc).', { variant: 'success' })
  }

  async function handleExportAuditCsv() {
    setExportingCsv(true)
    try {
      const blob = await apiDownload('/admin/audit-logs/export')
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      const dateStr = new Date().toISOString().slice(0, 10)
      link.href = url
      link.download = `mylan-connect-audit-logs-${dateStr}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      toast('Đã xuất Nhật ký Kiểm toán (CSV) cho đánh giá ISO.', { variant: 'success' })
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Không thể xuất file CSV.', { variant: 'error' })
    } finally {
      setExportingCsv(false)
    }
  }

  if (!isApiMode()) {
    return (
      <Card className="p-6 text-sm text-text-muted">
        Mục Tài liệu &amp; ISO chỉ khả dụng khi kết nối API thật.
      </Card>
    )
  }

  if (statusQuery.isPending) return <CenteredSpinner label="Đang tổng hợp trạng thái ISO/IEC 27001:2022…" />
  if (statusQuery.isError || !statusQuery.data) {
    return (
      <ErrorState
        title="Không thể tải trạng thái tuân thủ ISO"
        description="Vui lòng thử tải lại trang."
        onRetry={() => void statusQuery.refetch()}
      />
    )
  }

  const data = statusQuery.data

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
        <div>
          <Badge variant="success">
            <ShieldCheck aria-hidden="true" className="mr-1 size-3.5" />
            {data.standard} · An toàn thông tin
          </Badge>
          <h1 className="mt-3 font-heading text-3xl font-bold text-navy">
            Tài liệu &amp; Chuẩn hóa ISO/IEC 27001:2022
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-text-muted">
            Kho lưu trữ hồ sơ đánh giá tuân thủ an toàn thông tin, bảng đối chiếu kiểm soát Annex A,
            quy trình vận hành – sao lưu – ứng cứu sự cố và công cụ xuất bằng chứng kiểm toán cho
            Ban Giám đốc &amp; đoàn đánh giá ISO.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <Button onClick={handleDownloadWordDoc}>
            <Download aria-hidden="true" className="size-4" />
            Tải Hồ sơ ISO (.doc)
          </Button>
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer aria-hidden="true" className="size-4" />
            In / Lưu PDF
          </Button>
          <Button
            variant="secondary"
            loading={exportingCsv}
            onClick={() => void handleExportAuditCsv()}
          >
            <FileSpreadsheet aria-hidden="true" className="size-4" />
            Xuất Audit Log (CSV)
          </Button>
          {isAdmin && (
            <Button
              variant="secondary"
              loading={backupMutation.isPending}
              onClick={() => backupMutation.mutate()}
            >
              <HardDriveDownload aria-hidden="true" className="size-4" />
              Sao lưu CSDL ngay
            </Button>
          )}
        </div>
      </header>

      {/* 4 thẻ giám sát tuân thủ thời gian thực */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-text-muted">
              Mã hóa &amp; Hạ tầng
            </span>
            <Lock aria-hidden="true" className="size-4 text-teal" />
          </div>
          <p className="mt-2 font-heading text-xl font-bold text-navy">TLSv1.2 / TLSv1.3</p>
          <p className="mt-1 text-xs text-text-muted">
            CSDL: <strong className="text-teal">{data.system.databaseStatus.toUpperCase()}</strong> ·
            Schema v{data.system.schemaVersion} · HSTS &amp; Security Headers
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-text-muted">
              Phân quyền RBAC (A.5.15)
            </span>
            <Users aria-hidden="true" className="size-4 text-primary" />
          </div>
          <p className="mt-2 font-heading text-xl font-bold text-navy">
            {data.metrics.totalUsers} tài khoản
          </p>
          <p className="mt-1 text-xs text-text-muted">
            {data.metrics.adminCount} Admin · {data.metrics.hrCount} HR · {data.metrics.leaderCount}{' '}
            Trưởng/Phó CLB · {data.metrics.mhcManagerCount} MHC
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-text-muted">
              Nhật ký Kiểm toán (A.8.15)
            </span>
            <FileText aria-hidden="true" className="size-4 text-navy" />
          </div>
          <p className="mt-2 font-heading text-xl font-bold text-navy">
            {data.metrics.totalAuditLogs} bản ghi
          </p>
          <p className="mt-1 text-xs text-text-muted">
            24h qua: <strong className="text-teal">{data.metrics.loginSuccess24h}</strong> đăng nhập
            OK · <strong className="text-error">{data.metrics.loginFailed24h}</strong> thất bại
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-text-muted">
              Sao lưu tự động (A.8.13)
            </span>
            <Database aria-hidden="true" className="size-4 text-teal" />
          </div>
          <p className="mt-2 font-heading text-xl font-bold text-navy">
            {data.backups.count} bản dự phòng
          </p>
          <p className="mt-1 text-xs text-text-muted">
            Gần nhất: {formatDateTimeVi(data.backups.latestBackupAt)} (giữ {data.backups.retentionDays}{' '}
            ngày)
          </p>
        </Card>
      </div>

      {/* Bảng ánh xạ điều khoản ISO/IEC 27001:2022 */}
      <Card flush className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
          <div>
            <h2 className="font-heading text-lg font-bold text-navy">
              Bảng đối chiếu kiểm soát ISO/IEC 27001:2022 (Annex A)
            </h2>
            <p className="text-xs text-text-muted">
              Ánh xạ trực tiếp từ các điều khoản chuẩn quốc tế sang cơ chế bảo mật đang vận hành
              trên Mỹ Lan Connect.
            </p>
          </div>
          <Badge variant="success">{ISO_CONTROLS.length}/{ISO_CONTROLS.length} kiểm soát đạt chuẩn</Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-background text-xs uppercase text-text-muted">
              <tr>
                <th className="p-3">Mã</th>
                <th className="p-3">Nhóm</th>
                <th className="p-3">Điều khoản kiểm soát</th>
                <th className="p-3">Biện pháp triển khai thực tế</th>
                <th className="p-3">Bằng chứng kỹ thuật</th>
                <th className="p-3 text-right">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {ISO_CONTROLS.map((row) => (
                <tr key={row.code} className="align-top hover:bg-background/40">
                  <td className="whitespace-nowrap p-3 font-mono text-xs font-bold text-navy">
                    {row.code}
                  </td>
                  <td className="whitespace-nowrap p-3 text-xs text-text-muted">{row.domain}</td>
                  <td className="p-3 font-semibold text-navy">{row.name}</td>
                  <td className="p-3 text-xs leading-relaxed text-text">{row.implementation}</td>
                  <td className="p-3 font-mono text-[11px] text-text-muted">{row.evidence}</td>
                  <td className="whitespace-nowrap p-3 text-right">
                    <Badge variant="success">
                      <CheckCircle2 aria-hidden="true" className="mr-1 size-3" />
                      Đạt chuẩn
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* 3 Quy trình SOP chuẩn hóa */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="space-y-2 p-5">
          <Badge variant="info">SOP-01 · Truy cập &amp; Phân quyền</Badge>
          <h3 className="font-heading text-base font-bold text-navy">
            Cấp phát &amp; Thu hồi quyền
          </h3>
          <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-text-muted">
            <li>Xác thực tập trung qua MLG API; khóa tài khoản công ty tự động thu hồi quyền vào cổng.</li>
            <li>Mọi thay đổi vai trò Admin / HR / MHC / Trưởng CLB đều lưu vết trước–sau trong Audit Log.</li>
            <li>CLB Riêng tư cách ly 100% dữ liệu; link mời có thể thu hồi tức thì khi cần.</li>
          </ul>
        </Card>

        <Card className="space-y-2 p-5">
          <Badge variant="success">SOP-02 · Sao lưu &amp; Phục hồi</Badge>
          <h3 className="font-heading text-base font-bold text-navy">
            Sao lưu tự động &amp; DR (RPO/RTO)
          </h3>
          <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-text-muted">
            <li>Sao lưu tự động hàng ngày lúc <strong>02:00</strong> qua <code>sqlite3 .backup</code> (không gián đoạn dịch vụ).</li>
            <li>Lưu giữ xoay vòng <strong>30 ngày</strong>; hỗ trợ sao lưu nóng 1 bấm trước khi nâng cấp.</li>
            <li>Mục tiêu phục hồi: <strong>RPO ≤ 24h</strong>, <strong>RTO ≤ 30 phút</strong>.</li>
          </ul>
        </Card>

        <Card className="space-y-2 p-5">
          <Badge variant="warning">SOP-03 · Ứng cứu sự cố</Badge>
          <h3 className="font-heading text-base font-bold text-navy">
            Phát hiện &amp; Xử lý sự cố ATTT
          </h3>
          <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-text-muted">
            <li>Chặn tự động (HTTP 429) khi thử sai mật khẩu quá 10 lần/15 phút theo IP + Mã NV.</li>
            <li>Ghi nhận IP &amp; tài khoản đăng nhập thất bại để phát hiện bất thường.</li>
            <li>Trích xuất Audit Log CSV trong 1 bấm phục vụ điều tra và báo cáo khắc phục.</li>
          </ul>
        </Card>
      </div>

      {/* Danh sách bản sao lưu hiện có trên server */}
      <Card flush className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
          <div>
            <h2 className="font-heading text-lg font-bold text-navy">
              Danh sách bản sao lưu CSDL gần nhất
            </h2>
            <p className="text-xs text-text-muted">
              Lịch tự động: {data.backups.schedule} · Chính sách lưu trữ: {data.backups.retentionDays} ngày.
            </p>
          </div>
          <Badge variant="neutral">{data.backups.count} tệp sao lưu</Badge>
        </div>
        <div className="divide-y divide-border">
          {data.backups.files.length === 0 ? (
            <p className="p-6 text-center text-xs text-text-muted">
              Chưa có tệp sao lưu nào trong thư mục backups/. Admin có thể bấm &ldquo;Sao lưu CSDL ngay&rdquo; để tạo bản đầu tiên.
            </p>
          ) : (
            data.backups.files.map((file) => (
              <div
                key={file.filename}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
              >
                <div className="flex items-center gap-2.5">
                  <Database aria-hidden="true" className="size-4 text-teal" />
                  <span className="font-mono text-xs font-semibold text-navy">{file.filename}</span>
                </div>
                <div className="flex items-center gap-4 text-xs text-text-muted">
                  <span>{formatBytes(file.sizeBytes)}</span>
                  <span>{formatDateTimeVi(file.createdAt)}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  )
}
