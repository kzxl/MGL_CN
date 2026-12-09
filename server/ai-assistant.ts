import type { Express, NextFunction, Request, Response } from 'express'
import { z } from 'zod'

import { getAuth, requireAuth } from './auth.js'
import type { AppDatabase } from './data-store.js'

const chatInput = z.object({
  message: z.string().trim().min(1, 'Vui lòng nhập câu hỏi.').max(1000, 'Câu hỏi tối đa 1000 ký tự.'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(2000),
      }),
    )
    .max(12)
    .optional()
    .default([]),
})

function stripThinking(text: string): string {
  return text
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/\*\*/g, '')
    .trim()
}

function formatDateVi(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

async function buildInternalContext(database: AppDatabase, userId: string): Promise<string> {
  const [user, events, myRegs, clubs, myClubs, myPendingReqs, mySessions, mhcMember, recentPosts] =
    await Promise.all([
      database.get<{
        employee_id: string
        full_name: string
        department: string
        company: string
        roles: string
      }>('SELECT employee_id, full_name, department, company, roles FROM users WHERE id=?', [userId]),
      database.all<{
        id: string
        title: string
        category: string
        start_at: string
        end_at: string
        location: string
        capacity: number
        registered_count: number
        status: string
      }>(
        "SELECT id, title, category, start_at, end_at, location, capacity, registered_count, status FROM events WHERE status='PUBLISHED' ORDER BY start_at ASC LIMIT 20",
      ),
      database.all<{ event_id: string; title: string; status: string; short_code: string | null }>(
        `SELECT r.event_id, e.title, r.status, r.short_code
         FROM registrations r
         JOIN events e ON e.id = r.event_id
         WHERE r.user_id = ?
         ORDER BY r.registered_at DESC LIMIT 15`,
        [userId],
      ),
      database.all<{
        id: string
        name: string
        category: string
        description: string
        leader_name: string
        mhc_eligible: number | boolean
        member_count: number
      }>(
        `SELECT c.id, c.name, c.category, c.description, c.leader_name, c.mhc_eligible,
                (SELECT COUNT(*) FROM club_memberships cm WHERE cm.club_id = c.id) AS member_count
         FROM clubs c
         WHERE c.status='ACTIVE' AND COALESCE(c.visibility, 'PUBLIC') = 'PUBLIC'
         ORDER BY member_count DESC, c.name ASC LIMIT 30`,
      ),
      database.all<{ club_id: string; name: string; club_role: string; is_leader: number }>(
        `SELECT c.id AS club_id, c.name, m.club_role,
                CASE WHEN c.leader_user_id = ? THEN 1 ELSE 0 END AS is_leader
         FROM club_memberships m
         JOIN clubs c ON c.id = m.club_id
         WHERE m.user_id = ? AND c.status = 'ACTIVE'`,
        [userId, userId],
      ),
      database.all<{ club_name: string; created_at: string }>(
        `SELECT c.name AS club_name, r.created_at
         FROM club_join_requests r
         JOIN clubs c ON c.id = r.club_id
         WHERE r.user_id = ? AND r.status = 'PENDING'`,
        [userId],
      ),
      database.all<{
        club_name: string
        title: string
        starts_at: string
        location: string
        status: string
      }>(
        `SELECT c.name AS club_name, s.title, s.starts_at, s.location, s.status
         FROM club_sessions s
         JOIN clubs c ON c.id = s.club_id
         JOIN club_memberships m ON m.club_id = s.club_id AND m.user_id = ?
         WHERE s.status = 'SCHEDULED'
         ORDER BY s.starts_at ASC LIMIT 10`,
        [userId],
      ),
      database.get<{ status: string; sport: string | null; club_name: string | null }>(
        `SELECT mm.status, mm.sport, c.name AS club_name
         FROM mhc_members mm
         LEFT JOIN mhc_club_assignments a ON a.member_id = mm.id AND a.ended_at IS NULL
         LEFT JOIN clubs c ON c.id = a.club_id
         WHERE mm.user_id = ? AND mm.status = 'ACTIVE'
         LIMIT 1`,
        [userId],
      ),
      database.all<{ title: string; author_name: string; created_at: string }>(
        `SELECT p.title, p.author_name, p.created_at
           FROM community_posts p
           LEFT JOIN clubs c ON c.id = p.club_id
          WHERE (p.club_id IS NULL OR COALESCE(c.visibility, 'PUBLIC') = 'PUBLIC'
                 OR c.leader_user_id = ?
                 OR EXISTS (SELECT 1 FROM club_memberships m WHERE m.club_id = c.id AND m.user_id = ?))
          ORDER BY p.created_at DESC LIMIT 5`,
        [userId, userId],
      ),
    ])

  const lines: string[] = []
  const todayVi = new Date().toLocaleDateString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
  lines.push(`Ngày hiện tại: ${todayVi}.`)
  if (user) {
    lines.push(
      `Nhân viên đang hỏi: ${user.full_name} (Mã NV: ${user.employee_id}, Phòng ban: ${user.department}, Công ty: ${user.company}).`,
    )
  }

  lines.push('\n[SỰ KIỆN ĐANG CÔNG BỐ TRÊN CỔNG]')
  if (events.length === 0) {
    lines.push('- Hiện chưa có sự kiện nào đang công bố.')
  } else {
    for (const e of events) {
      const slotsLeft = Math.max(e.capacity - e.registered_count, 0)
      lines.push(
        `- "${e.title}" | Bắt đầu: ${formatDateVi(e.start_at)} | Địa điểm: ${e.location} | Còn ${slotsLeft}/${e.capacity} chỗ`,
      )
    }
  }

  lines.push('\n[SỰ KIỆN NHÂN VIÊN NÀY ĐÃ ĐĂNG KÝ]')
  if (myRegs.length === 0) {
    lines.push('- Chưa đăng ký sự kiện nào.')
  } else {
    for (const r of myRegs) {
      lines.push(`- "${r.title}" | Trạng thái: ${r.status}${r.short_code ? ` | Mã vé: ${r.short_code}` : ''}`)
    }
  }

  lines.push('\n[CÂU LẠC BỘ ĐANG HOẠT ĐỘNG]')
  if (clubs.length === 0) {
    lines.push('- Hiện chưa có câu lạc bộ nào đang hoạt động.')
  } else {
    for (const c of clubs) {
      lines.push(
        `- "${c.name}" (${c.category}) | Trưởng CLB: ${c.leader_name} | ${c.member_count} thành viên${c.mhc_eligible ? ' | Đủ điều kiện Hội MHC' : ''} | Mô tả: ${c.description.slice(0, 140)}`,
      )
    }
  }

  lines.push('\n[CLB NHÂN VIÊN NÀY ĐANG THAM GIA]')
  if (myClubs.length === 0) {
    lines.push('- Chưa tham gia CLB nào.')
  } else {
    for (const mc of myClubs) {
      const roleLabel = mc.is_leader ? 'Trưởng CLB' : mc.club_role === 'DEPUTY' ? 'Phó CLB' : 'Thành viên'
      lines.push(`- "${mc.name}" (Vai trò: ${roleLabel})`)
    }
  }

  if (myPendingReqs.length > 0) {
    lines.push('\n[YÊU CẦU GIA NHẬP CLB ĐANG CHỜ DUYỆT]')
    for (const pr of myPendingReqs) {
      lines.push(`- "${pr.club_name}" (gửi lúc ${formatDateVi(pr.created_at)})`)
    }
  }

  lines.push('\n[LỊCH SINH HOẠT CLB SẮP TỚI CỦA NHÂN VIÊN]')
  if (mySessions.length === 0) {
    lines.push('- Chưa có buổi sinh hoạt sắp tới nào.')
  } else {
    for (const s of mySessions) {
      lines.push(`- [${s.club_name}] "${s.title}" | ${formatDateVi(s.starts_at)} | Địa điểm: ${s.location}`)
    }
  }

  lines.push('\n[TRẠNG THÁI HỘI MHC CỦA NHÂN VIÊN NÀY]')
  if (!mhcMember) {
    lines.push('- Không thuộc danh sách hội viên Hội MHC.')
  } else {
    lines.push(
      `- Là hội viên Hội MHC đang hoạt động${mhcMember.club_name ? ` | CLB rèn luyện: ${mhcMember.club_name}` : ' | Chưa chọn CLB rèn luyện'}.`,
    )
  }

  if (recentPosts.length > 0) {
    lines.push('\n[BÀI VIẾT CỘNG ĐỒNG GẦN ĐÂY]')
    for (const p of recentPosts) {
      lines.push(`- "${p.title}" bởi ${p.author_name} (${formatDateVi(p.created_at)})`)
    }
  }

  lines.push('\n[HƯỚNG DẪN NHANH CÁC CHỨC NĂNG TRÊN CỔNG MỸ LAN CONNECT]')
  lines.push('- Khám phá & đăng ký sự kiện: vào mục "Sự kiện" (/events), chọn sự kiện và bấm đăng ký để nhận vé QR ở mục "Vé của tôi" (/tickets).')
  lines.push('- Tham gia CLB: vào mục "Câu lạc bộ" (/clubs) → chọn CLB → bấm "Đăng ký tham gia CLB". Trưởng CLB, Phó CLB (Ban chủ nhiệm) hoặc Quản trị viên sẽ duyệt yêu cầu.')
  lines.push('- Đề xuất lập CLB mới: vào mục "Câu lạc bộ" → bấm "Đề xuất CLB mới" (/clubs/propose).')
  lines.push('- Nhóm chat CLB: sau khi trở thành thành viên CLB, vào mục "MLG Chat" (/chat) hoặc bấm nút "Nhóm chat CLB" ngay trong trang chi tiết CLB để nhắn tin, gửi ảnh. Ban chủ nhiệm có thể tạo thêm nhóm chat con và ghim tin nhắn.')
  lines.push('- Quản lý CLB (dành cho Trưởng CLB & Phó CLB): vào mục "CLB của tôi" (/my-club) để duyệt thành viên mới, bổ nhiệm Phó CLB, tạo lịch sinh hoạt và điểm danh.')
  lines.push(
    '- Hỗ trợ trực tiếp từ Quản trị viên: KHÔNG cần gọi điện hay gửi email. Khi cần hỗ trợ tài khoản, sự kiện, CLB hay báo lỗi, hãy bấm nút "Chat hỗ trợ Admin" ngay trong khung Trợ lý AI này hoặc vào mục "MLG Chat" (/chat?support=1) → chọn "Hỗ trợ trực tiếp" để nhắn tin trực tiếp và gửi ảnh chụp màn hình cho Quản trị viên xử lý ngay.',
  )

  return lines.join('\n')
}

export function registerAiAssistantRoutes(app: Express, database: AppDatabase) {
  app.post(
    '/api/ai/assistant/chat',
    requireAuth,
    async (request: Request, response: Response, next: NextFunction) => {
      try {
        const parsed = chatInput.safeParse(request.body)
        if (!parsed.success) {
          response.status(400).json({
            error: 'VALIDATION_ERROR',
            message: parsed.error.issues[0]?.message ?? 'Câu hỏi không hợp lệ.',
          })
          return
        }

        const aiUrl = process.env.MLG_AI_API_URL?.trim()
        const aiKey = process.env.MLG_AI_API_KEY?.trim()
        const aiModel = process.env.MLG_AI_MODEL?.trim() || 'qwen3.5-9b'

        if (!aiUrl || !aiKey) {
          response.status(503).json({
            error: 'AI_NOT_CONFIGURED',
            message: 'Trợ lý AI nội bộ chưa được cấu hình trên máy chủ.',
          })
          return
        }

        const auth = getAuth(request)
        const internalContext = await buildInternalContext(database, auth.id)

        const systemPrompt = [
          'Bạn là Trợ lý AI nội bộ chính thức của cổng Mỹ Lan Connect (Tập đoàn Mỹ Lan).',
          'QUY TẮC BẮT BUỘC:',
          '1. CHỈ trả lời các câu hỏi liên quan đến dữ liệu và hướng dẫn sử dụng của cổng Mỹ Lan Connect (sự kiện, câu lạc bộ, nhóm chat CLB, lịch sinh hoạt, vé QR, Hội MHC của chính nhân viên đang hỏi, cộng đồng, kênh hỗ trợ).',
          '2. CHỈ sử dụng đúng dữ liệu nội bộ được cung cấp bên dưới. Tuyệt đối KHÔNG bịa đặt sự kiện, CLB, ngày giờ hay số liệu không có trong dữ liệu.',
          '3. Nếu người dùng hỏi chuyện ngoài phạm vi cổng Mỹ Lan Connect (ví dụ: doanh số ERP, lương thưởng, tin tức bên ngoài, lập trình, kiến thức chung, hoặc dữ liệu riêng tư của người khác), hãy lịch sự từ chối ngắn gọn và nhắc rằng bạn chỉ hỗ trợ tra cứu thông tin nội bộ trên Mỹ Lan Connect.',
          '4. Trả lời bằng tiếng Việt tự nhiên, ngắn gọn, rõ ràng, dùng gạch đầu dòng (-) khi liệt kê, KHÔNG dùng ký hiệu Markdown như ** hoặc ##. Khi người dùng cần hỗ trợ trực tiếp từ quản trị viên, luôn hướng dẫn bấm nút "Chat hỗ trợ Admin" ngay trong khung này hoặc vào MLG Chat → Hỗ trợ trực tiếp (không nhắc số điện thoại VoIP hay email).',
          '',
          '=== DỮ LIỆU NỘI BỘ HIỆN TẠI ===',
          internalContext,
        ].join('\n')

        const messages = [
          { role: 'system', content: systemPrompt },
          ...parsed.data.history.slice(-8).map((item) => ({
            role: item.role,
            content: item.content,
          })),
          { role: 'user', content: parsed.data.message },
        ]

        const controller = new AbortController()
        const timeout = setTimeout(() => controller.abort(), 30_000)

        let aiResponse: globalThis.Response
        try {
          aiResponse = await fetch(aiUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${aiKey}`,
            },
            body: JSON.stringify({
              model: aiModel,
              messages,
              max_tokens: 1024,
              stream: false,
              temperature: 0.3,
              top_p: 0.9,
              chat_template_kwargs: {
                enable_thinking: false,
              },
            }),
            signal: controller.signal,
          })
        } finally {
          clearTimeout(timeout)
        }

        if (!aiResponse.ok) {
          response.status(502).json({
            error: 'AI_UPSTREAM_ERROR',
            message: 'Không thể kết nối tới máy chủ AI nội bộ lúc này. Vui lòng thử lại sau.',
          })
          return
        }

        const json = (await aiResponse.json()) as {
          choices?: Array<{ message?: { content?: string } }>
        }
        const rawReply = json.choices?.[0]?.message?.content ?? ''
        const reply = stripThinking(rawReply) || 'Xin lỗi, tôi chưa có câu trả lời phù hợp. Bạn thử diễn đạt lại câu hỏi nhé.'

        response.json({
          data: {
            reply,
            model: aiModel,
            createdAt: new Date().toISOString(),
          },
        })
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
          response.status(504).json({
            error: 'AI_TIMEOUT',
            message: 'Máy chủ AI nội bộ phản hồi chậm. Vui lòng thử lại sau.',
          })
          return
        }
        next(error)
      }
    },
  )
}
