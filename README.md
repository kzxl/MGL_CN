# Mỹ Lan Connect

Nền tảng cộng đồng nội bộ dành cho nhân viên Mỹ Lan Group — khám phá sự kiện, tham gia câu lạc bộ, quản lý lịch cá nhân, theo dõi hoạt động cộng đồng, gửi lời cảm ơn và ghi nhận đóng góp.

## Mục tiêu dự án

- **Employee-facing:** đăng nhập nội bộ bằng mã nhân viên + mật khẩu, onboarding, trang chủ cá nhân hóa, khám phá & đăng ký sự kiện, danh sách chờ, vé QR check-in, câu lạc bộ, lịch cá nhân, cộng đồng & recap, tìm kiếm toàn cục, thông báo, hồ sơ & thành tích, đề xuất thành lập CLB.
- **Administrative:** dashboard HR, quản lý sự kiện, tạo sự kiện, quản lý CLB, phê duyệt đề xuất, báo cáo & phân tích, thành viên và phân quyền.

Ứng dụng hiện gồm frontend React và backend REST API chạy bằng Node.js/Express với SQLite cho môi trường phát triển.

## Tech stack

| Thành phần    | Lựa chọn                                                                         |
| ------------- | -------------------------------------------------------------------------------- |
| Framework     | React 19 + TypeScript strict mode                                                |
| Build         | Vite                                                                             |
| Styling       | Tailwind CSS 4 (tokens là CSS variables duy nhất trong `src/styles/globals.css`) |
| Routing       | React Router (declarative)                                                       |
| Server state  | TanStack Query                                                                   |
| UI primitives | Radix Dialog (Dialog & ResponsiveSheet)                                          |
| Icons         | lucide-react                                                                     |
| Fonts         | @fontsource (Plus Jakarta Sans) — local, không Google Fonts CDN                  |
| Test          | Vitest + React Testing Library                                                   |
| Lint/Format   | ESLint (flat config) + Prettier                                                  |
| Backend       | Express, Zod, JWT, Node SQLite                                                   |
| Deploy        | Docker Compose, Nginx reverse proxy, GitHub Actions CI                           |

## Yêu cầu

- **Node.js >= 20.19** (khuyến nghị Node 22 LTS — dự án được phát triển trên Node **v22.23.2**)
- npm >= 10

## Cài đặt

```bash
npm install
cp .env.example .env
```

Chạy frontend và API trong hai terminal:

```bash
npm run dev:api
npm run dev
```

API mặc định tại `http://localhost:8787`; Vite chuyển tiếp các request `/api` sang backend.
Đặt `VITE_DATA_SOURCE=api` để frontend dùng REST API; bỏ biến hoặc đặt `mock` để chạy độc lập bằng dữ liệu local.

## Scripts

| Script                           | Mô tả                                              |
| -------------------------------- | -------------------------------------------------- |
| `npm run dev`                    | Dev server                                         |
| `npm run dev:api`                | API server với chế độ watch                        |
| `npm run start:api`              | Chạy API server                                    |
| `npm run build`                  | Typecheck rồi build production                     |
| `npm run typecheck`              | Kiểm tra type (`tsc --noEmit`)                     |
| `npm run lint`                   | ESLint                                             |
| `npm run format`                 | Prettier format toàn bộ                            |
| `npm run format:check`           | Prettier check                                     |
| `npm test`                       | Vitest watch                                       |
| `npm run test:run`               | Vitest run một lần                                 |
| `npm run test:e2e`               | Playwright E2E (API + Vite + SQLite riêng)         |
| `npm run test:e2e:ui`            | Playwright UI mode                                 |
| `npm run test:e2e:headed`        | Playwright chạy có giao diện                       |
| `npm run e2e:install`            | Cài Chromium cho Playwright (chạy một lần)         |
| `npm run db:clean-demo -- --yes` | Backup DB rồi xóa dữ liệu seed/demo                |
| `npm run db:import-employees`    | Import danh bạ nhân viên đang làm việc từ MLG      |
| `npm run verify`                 | typecheck + lint + format:check + test:run + build |

Trang QA design system: `/dev/ui` (chỉ development, không đưa vào navigation production).

## Playwright E2E

```bash
npm run e2e:install   # lần đầu trên máy mới
npm run test:e2e
```

- Playwright tự khởi động API ở `127.0.0.1:8799` và Vite ở `127.0.0.1:5181`.
- API dùng database SQLite riêng `.e2e/mylan-connect-e2e.sqlite`, bị xóa và seed lại mỗi lần chạy; không đụng database dev/production.
- `scripts/e2e-api.ts` bật `ALLOW_MOCK_LOGIN=true` trong `NODE_ENV=test`. Đây là đường đăng nhập test-only vì MLG auth thật cần tài khoản/mạng nội bộ; backend, session, role và database vẫn là luồng thật.
- Bộ test chạy tuần tự theo vòng đời: Employee `ML-2022-084` hoàn tất onboarding + chọn CLB MHC → HR `ML-HR-001` tạo sự kiện → Employee đăng ký nhận vé → HR check-in → Employee thấy vé đã check-in → kiểm tra quyền xem thống kê và khu quản trị.
- Báo cáo HTML: `npm run test:e2e:report`. Trace/video/screenshot của lần lỗi nằm trong `test-results/`.

## Cấu trúc thư mục

```
src/
├── app/                  # App, providers, router skeleton, ErrorBoundary
├── components/
│   ├── ui/               # UI primitives nền móng
│   └── layout/           # Employee shell, Admin shell, Auth shell, PageContainer, SkipLink
├── pages/                # PlaceholderPage, NotFoundPage, DevUiPage
├── lib/                  # cn(), queryClient, navigation constants
├── styles/               # globals.css — design tokens (nguồn duy nhất)
├── test/                 # setup, helpers, tests
├── main.tsx
└── vite-env.d.ts
public/
└── assets/brand/         # Logo, hero, placeholder copy từ UI_UX/00. Brand Assets
UI_UX/                    # Nguồn thiết kế — CHỈ ĐỌC
data_old/                 # Lưu trữ cũ — không dùng
server/                   # REST API, SQLite schema, JWT/RBAC và API tests
```

## Backend API

- `POST /api/auth/internal-login`, `POST /api/auth/internal-login/2fa` — đăng nhập bằng tài khoản nhân viên MLG thật qua `mlgauth`, hỗ trợ 2FA và cấp phiên ứng dụng.
- `POST /api/auth/mock-login` — đăng nhập môi trường phát triển bằng mã nhân viên.
- `POST /api/auth/refresh` — xoay refresh token HttpOnly và cấp access token mới.
- `POST /api/auth/logout` — thu hồi refresh session hiện tại.
- `GET /api/events` và `GET /api/events/:id` — dữ liệu sự kiện đã bảo vệ bằng JWT.
- `POST /api/events` — HR/Admin tạo sự kiện, validate payload bằng Zod.
- `PATCH /api/events/:id` — HR/Admin chỉnh sửa sự kiện, kể cả ảnh bìa.
- `DELETE /api/events/:id` — HR/Admin xóa sự kiện và các đăng ký liên quan.
- `POST /api/events/:id/register` — đăng ký idempotent, chống đăng ký trùng.
- `GET /api/admin/approvals` — danh sách yêu cầu chờ duyệt.
- `PATCH /api/admin/approvals/:id` — HR/Admin duyệt hoặc từ chối; duyệt yêu cầu CLB sẽ tạo CLB thật, gán người đề xuất làm trưởng CLB và thêm CLB vào danh sách khám phá.
- `POST /api/admin/uploads/images` — HR/Admin/trưởng CLB upload JPEG/PNG/WebP tối đa 5 MB, kiểm tra MIME và chữ ký file; dùng cho ảnh bìa sự kiện, CLB và giải đấu.
- `POST /api/auth/onboarding` — lưu sở thích/khung giờ/thông báo, tự động ghi danh CLB đã chọn và đánh dấu hoàn tất onboarding.
- `GET /api/search?q=...` — tìm kiếm toàn cục trên sự kiện, CLB, bài viết cộng đồng và đồng nghiệp.
- `GET /api/community/posts` — feed cộng đồng kèm avatar người đăng; `POST /api/community/posts` tạo bài.
- `PATCH /api/community/posts/:id` — tác giả sửa nội dung và ảnh/video của bài viết mình; HR/ADMIN không sửa nội dung của người khác.
- `DELETE /api/community/posts/:id` — tác giả hoặc HR/ADMIN xóa bài viết và dữ liệu like/comment liên quan.
- `GET /api/navigation` — cấu hình thứ tự/ẩn hiện sidebar nhân viên cho user đã đăng nhập.
- `PUT /api/admin/navigation` — HR/ADMIN cập nhật thứ tự và trạng thái hiển thị các mục menu.
- `GET /api/users/colleagues?q=...` — danh bạ đồng nghiệp (loại tài khoản hiện tại) cho luồng gửi Lời cảm ơn.
- `POST|DELETE /api/me/avatar`, `POST|DELETE /api/me/cover` — nhân viên tự đổi/xóa ảnh đại diện và ảnh bìa (multipart `image`, JPEG/PNG/WebP tối đa 5 MB).
- `POST /api/admin/checkin` — quét/nhập mã QR để check-in, chặn quét trùng và vé đã hủy; HR/Admin.
- `POST /api/registrations/:id/checkin` — check-in theo ID vé cho quầy vận hành.
- `GET /api/admin/metrics` — KPI, xu hướng 8 tuần, tỷ lệ theo khối ban, CLB nổi bật và hàng đợi phê duyệt.
- `GET /api/admin/reports` và `GET /api/admin/reports/export` — báo cáo JSON và xuất CSV từ dữ liệu thật.
- `GET /api/auth/microsoft/status|start|callback`, `POST /api/auth/microsoft/exchange` — Microsoft Entra ID Authorization Code Flow.
- `GET /api/mhc/me`, `POST /api/mhc/assign-club` — hồ sơ Hội MHC, CLB rèn luyện và luồng bắt buộc chọn CLB.
- `GET /api/mhc/meetings`, `POST /api/mhc/meetings/:id/absence` — lịch họp Hội MHC và báo vắng họp.
- `GET|POST|DELETE /api/mhc/training-logs` — nhật ký tập ngoài CLB của hội viên.
- `GET /api/clubs/sessions`, `POST /api/mhc/sessions/:id/absence` — lịch sinh hoạt/buổi rèn luyện và báo vắng.
- `GET|POST /api/admin/mhc/meetings`, `PATCH|DELETE /api/admin/mhc/meetings/:id`, `GET|POST /api/admin/mhc/meetings/:id/attendance` — quản lý và điểm danh buổi họp Hội MHC.
- `GET /api/admin/mhc/training-logs` — quản trị xem nhật ký tập ngoài CLB.
- `GET|POST /api/admin/mhc/members`, `PATCH /api/admin/mhc/members/:id` — quản lý hội viên, trạng thái và phân CLB.
- `GET /api/admin/mhc/absences`, `GET /api/admin/mhc/sessions`, `GET|POST /api/admin/mhc/sessions/:id/attendance` — vắng họp, lịch rèn luyện và điểm danh.
- `POST /api/admin/mhc/sync-mlg` — kéo danh sách hội viên MHC thật từ `mlgapi` và upsert vào `users`/`mhc_members` (HR/ADMIN/MHC_MANAGER).
- `GET /api/admin/mhc/reports`, `GET /api/admin/mhc/export`, `POST /api/admin/mhc/import`, `GET /api/admin/mhc/audit` — thống kê, CSV, import từ đợt sàng lọc và nhật ký truy cập.
- `PATCH /api/admin/mhc/clubs/:id` — bật/tắt CLB đủ điều kiện rèn luyện MHC.
- `GET /api/my-clubs`, `GET|POST /api/my-clubs/:clubId/sessions`, `PATCH /api/my-clubs/:clubId/sessions/:sessionId`, `GET /api/my-clubs/:clubId/members`, `GET|POST /api/my-clubs/:clubId/sessions/:sessionId/attendance` — trưởng CLB quản lý đúng CLB được giao; ADMIN cũng phải được gán làm trưởng mới quản lý được.
- `PATCH /api/admin/clubs/:id/leader` — ADMIN gán trưởng CLB cho một tài khoản và tự bổ sung role `CLUB_LEADER`.
- `PATCH /api/admin/clubs/:id` — HR/ADMIN sửa tên, nhóm, mô tả, ảnh bìa và logo CLB.
- `DELETE /api/admin/clubs/:id` — HR/ADMIN xóa CLB; chặn nếu CLB còn giải đấu, lịch sinh hoạt hoặc dữ liệu Hội MHC.
- `GET /api/tournaments`, `GET /api/tournaments/:id` — danh sách và chi tiết giải đấu (môn, người/đội, lịch, bảng xếp hạng).
- `POST /api/tournaments` — HR/ADMIN tạo giải toàn công ty; ADMIN hoặc trưởng CLB tạo giải CLB; mỗi giải có nhiều môn.
- `PATCH /api/tournaments/:id` — BTC/HR/ADMIN sửa thông tin, trạng thái và ảnh bìa giải.
- `DELETE /api/tournaments/:id` — BTC/HR/ADMIN xóa giải cùng toàn bộ môn, đăng ký và lịch đấu.
- `POST /api/tournaments/:id/sports/:sportId/register` — đăng ký cá nhân hoặc tạo đội (đội trưởng + mã nhân viên thành viên).
- `POST /api/tournaments/:id/sports/:sportId/generate` — BTC sinh lịch/vòng tiếp theo theo thể thức.
- `PATCH /api/tournaments/matches/:matchId` — BTC nhập tỷ số; bảng xếp hạng tính từ các trận đã hoàn tất.

Access token hết hạn sau 15 phút; refresh token xoay vòng sau mỗi lần sử dụng và hết hạn sau 7 ngày. API client tự refresh sớm trước khi access token hết hạn, gộp các request hết hạn đồng thời và dùng Web Locks để tuần tự hoá refresh giữa các tab. Ô “Ghi nhớ mật khẩu” trên trang đăng nhập chỉ lưu mã nhân viên trên thiết bị; mật khẩu do trình duyệt/password manager quản lý và không được lưu trong localStorage hay database của ứng dụng. Các endpoint đăng nhập/OTP bị giới hạn 5 lần trong 15 phút theo IP, endpoint và mã nhân viên; `/api/auth/internal-login*` giới hạn 10 lần/15 phút.
`mock-login` và OTP mô phỏng bị chặn khi `NODE_ENV=production` (trừ khi đặt `ALLOW_MOCK_LOGIN=true`); production dùng đăng nhập nội bộ thật hoặc Microsoft SSO.

Database có bảng `schema_migrations`; PostgreSQL/SQLite hiện mang schema version `19` (check-in, onboarding
data, mã trao đổi SSO, Hội MHC, họp Hội MHC, nhật ký tập ngoài CLB, phiên MLG API mã hóa, trưởng CLB
`clubs.leader_user_id`, ảnh hồ sơ `users.avatar_url`/`cover_url`, giải đấu `tournaments`/`tournament_*` với loại hình hội thao/trò chơi nhân gian, mã vé ngắn `registrations.short_code`, nguồn role `users.roles_override`/`env_roles`, tác giả bài viết cộng đồng `community_posts.author_user_id`, cấu hình điều hướng `navigation_items`, payload/liên kết CLB của yêu cầu phê duyệt và ảnh bìa/logo `events`/`clubs`/`tournaments`). Dữ liệu PostgreSQL và ảnh upload được
đặt ngoài container bằng Docker volume.

Kiểm tra và sao lưu database Docker:

```bash
curl --fail http://localhost:8081/api/health/ready
npm run db:backup
npm run db:restore -- /đường/dẫn/mylan-connect-postgres-TIMESTAMP.dump --confirm
```

Backup PostgreSQL dùng định dạng custom của `pg_dump`, được kiểm tra bằng `pg_restore --list` và lưu
trong `backups/` (không đưa vào Git). Restore luôn tạo thêm một safety backup của database hiện tại,
dừng API trong lúc thay dữ liệu, tự khởi động lại và chờ readiness. Các lệnh SQLite cũ chỉ còn phục vụ
rollback/test qua `db:sqlite:backup` và `db:sqlite:restore`.

PostgreSQL là database mặc định của API khi chạy Docker (`DATABASE_DRIVER=postgres`). SQLite vẫn
được giữ làm adapter cho unit test và phát triển độc lập; runtime Docker production không còn dùng
file SQLite:

```bash
docker compose up -d postgres api web
docker compose exec api npm run db:postgres:migrate
docker compose exec api npm run db:postgres:health
docker compose exec api npm run db:postgres:import-sqlite
docker compose exec api npm run db:postgres:verify-parity
```

Các migration PostgreSQL nằm trong `deploy/postgres/` (version 19 gồm check-in, onboarding data, mã
trao đổi SSO, Hội MHC, họp Hội MHC, nhật ký tập ngoài CLB, phiên MLG API, trưởng CLB, ảnh hồ sơ, giải đấu, mã vé ngắn, nguồn role, loại hình giải đấu, tác giả bài viết cộng đồng, cấu hình điều hướng, payload duyệt CLB, ảnh bìa sự kiện/CLB/giải đấu, cờ chống tạo lại CLB đã xóa và logo CLB). Lệnh import chạy trong transaction, xóa dữ liệu nghiệp vụ PostgreSQL hiện tại rồi sao
chép toàn bộ dữ liệu SQLite. `verify-parity` dùng trước khi cutover hoặc sau một lần import; không
dùng nó để so sánh sau khi PostgreSQL đã nhận dữ liệu mới từ ứng dụng. Không dùng mật khẩu mặc định
khi triển khai production.

Container API trỏ `DATABASE_PATH=/data/mylan-connect.sqlite`; để import, đặt file SQLite vào volume
`mylan-data` (mount tại `/data`) hoặc dùng `docker compose cp ./mylan-connect.sqlite api:/data/mylan-connect.sqlite`.

Container API tự chạy migration có advisory lock trước khi mở HTTP server. Web chỉ khởi động sau khi
API vượt qua healthcheck, vì vậy một bản deploy có migration lỗi sẽ không nhận traffic như bình thường.

## Đăng nhập nội bộ thật (MLG auth API)

- `/api/auth/internal-login` là endpoint của **backend Mỹ Lan Connect**, không phải endpoint của hệ
  thống MLG. Trình duyệt gọi endpoint nội bộ này; backend mới gọi server-to-server tới
  `https://mlgauth.mylanhosting.com/api/auth/login` (MLG auth API không mở CORS, đồng thời cách này
  giữ mật khẩu/MD5/token MLG khỏi trình duyệt).
- Auth API: `https://mlgauth.mylanhosting.com`; Swagger tham khảo:
  `https://mlgaibe.mylanhosting.com/swagger/index.html` (nhóm Auth).
- Trang `/login` khi `VITE_DATA_SOURCE=api` chỉ hiển thị form **Tài khoản nhân viên Mỹ Lan** (mã nhân
  viên và mật khẩu). Nút SSO Microsoft và OTP SMS đã được bỏ khỏi giao diện vì ứng dụng dùng nội bộ;
  các endpoint SSO/OTP phía backend vẫn được giữ cho tương lai nhưng không hiển thị.
- Backend gọi `/api/auth/login` với `{ employeeCode, passwordHash }`, trong đó
  `passwordHash = MD5(password)` — đúng contract đang dùng của MLG Office. Mã nhân viên được chuẩn hóa
  chữ hoa.
- Nếu tài khoản bật 2FA, API trả `requiresTwoFactor`; giao diện chuyển sang nhập mã 6 số và backend gọi
  `/api/auth/2fa-login-verify`. Tài khoản chưa bật 2FA sẽ vào thẳng sau bước mật khẩu.
- Sau khi xác thực, backend đọc `/api/auth/me`, tạo/cập nhật user nội bộ (mặc định role `EMPLOYEE`) rồi
  cấp JWT + refresh cookie của Mỹ Lan Connect. Mật khẩu, MD5 và token của MLG không được lưu lại.
- Role HR/ADMIN chỉ được cấp thêm khi mã nhân viên nằm trong `MLG_INTERNAL_ADMIN_EMPLOYEE_CODES`; role
  đã gán trong app (ví dụ `MHC_MANAGER`) được giữ nguyên khi đăng nhập lại.
- Bộ giới hạn thử đăng nhập nội bộ là 10 lần/15 phút theo IP + mã nhân viên; đăng nhập thành công được
  xóa khỏi bộ đếm để không tự khóa khi test nhiều lần.
- Trang test nội bộ `/real-api` vẫn dùng để gọi trực tiếp các endpoint `mlgauth` qua proxy: nhập
  `employeeCode` + mật khẩu/MD5, hỗ trợ 2FA, lưu token trong bộ nhớ trang và gọi `/api/auth/me`,
  `/token-info`, `/check-ip`, `/2fa-*`, `/refresh-token`, `/logout`, `/khuvuc/*`; có raw request cho
  mọi endpoint `/api/auth/*`.
- API thật không trả CORS header, nên trình duyệt gọi qua proxy server-side
  `POST /api/real-mlg/request` (chỉ cho phép các path `/api/auth/*`, giới hạn tần suất, không log
  mật khẩu/token).
- Dev bật proxy mặc định; production tắt trừ khi đặt `MLG_REAL_API_PROXY_ENABLED=true`.
  Base URL cấu hình bằng `MLG_REAL_API_BASE_URL` (mặc định `https://mlgauth.mylanhosting.com`).
- Không lưu mật khẩu/token vào localStorage; token chỉ sống trong bộ nhớ trang. Không thử sai mật
  khẩu nhiều lần để tránh khóa tài khoản thật.

## Ảnh đại diện và ảnh bìa hồ sơ

- Khi đăng nhập thật, backend đọc trường `hinhAnh` từ `GET /api/auth/me` của `mlgauth`. API này trả ảnh
  dạng **hex** (`0xFFD8...`); `mlgapi` (`/nhan-vien/getMa/{code}`) trả **base64**. Backend chuẩn hóa cả
  hai về data URL JPEG/PNG/WebP và lưu vào `users.avatar_url` (nguồn `MLG`). Các trường cá nhân khác
  trong `/nhan-vien/getMa` như CMND/BHXH/địa chỉ không được lưu vào ứng dụng.
- Ảnh đại diện MLG được làm mới ở mỗi lần đăng nhập **chỉ khi** người dùng chưa tự đổi ảnh. Khi nhân
  viên upload ảnh riêng, `users.avatar_source` chuyển thành `CUSTOM` và các lần đăng nhập sau không ghi
  đè. Xóa ảnh đại diện sẽ đặt lại nguồn `MLG` để lần đăng nhập kế tiếp lấy lại ảnh công ty.
- Trang `/profile` cho phép tự chọn ảnh đại diện và ảnh bìa. Ảnh được cắt/nén phía trình duyệt
  (avatar 512×512, bìa 1600×600) trước khi gửi; backend kiểm tra chữ ký file, giới hạn 5 MB và lưu vào
  `UPLOAD_DIR` (mặc định `uploads/`), trả URL `/uploads/...`.
- Ảnh bìa chỉ do người dùng tự đặt; chưa có ảnh bìa từ MLG API. Phiên đăng nhập đã tồn tại trước khi
  nâng cấp cần đăng xuất/đăng nhập lại để nhận các trường `avatarUrl`/`coverUrl` mới.

## Điểm gắn kết và ngày trên trang chủ

- Điểm gắn kết được tính từ hoạt động thật, không có điểm khởi tạo cho tài khoản mới:
  20 điểm/sự kiện còn hiệu lực, 10 điểm/CLB đã tham gia và 5 điểm/lời cảm ơn nhận được. Cứ 100 điểm lên
  một cấp; tài khoản chưa hoạt động bắt đầu ở 0 điểm, cấp 1.
- Ngày trên trang chủ lấy theo thời gian hiện tại và múi giờ `Asia/Ho_Chi_Minh`, không dùng ngày seed cố
  định.

## API Console

- Development: `/dev/api` mở được ngay không cần đăng nhập (chỉ tồn tại khi `import.meta.env.DEV`).
- Quản trị: `/admin/api` (chỉ **ADMIN**) — danh mục endpoint, request builder (path/query/JSON body), gửi
  request bằng token hiện tại và xem status, thời gian, headers và response.
- Request thay đổi dữ liệu (POST/PATCH/PUT/DELETE) yêu cầu tick xác nhận trước khi gửi.
- Console chỉ gửi request thật khi `VITE_DATA_SOURCE=api`; ở chế độ mock trang vẫn hiển thị danh mục.
- `GET http://localhost:8787/` trả JSON mô tả service kèm link `health`, `ready` và `console`.

## Phân quyền quản trị

| Role          | Phạm vi                                                                                                                                      |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `EMPLOYEE`    | Cổng nhân viên: sự kiện, CLB, Hội MHC, lịch, cộng đồng, hồ sơ.                                                                               |
| `CLUB_LEADER` | Quản lý CLB được giao tại `/my-club`: tạo/sửa buổi tập, xem thành viên và điểm danh. ADMIN cũng cần được gán trưởng CLB mới vào được CLB đó. |
| `HR`          | Dashboard, sự kiện, check-in, CLB, phê duyệt, báo cáo, thành viên (chỉ đọc quyền), cài đặt và Hội MHC. Dữ liệu sức khỏe MHC chi tiết bị che. |
| `ADMIN`       | Toàn quyền quản trị, phân quyền tài khoản, gán trưởng CLB, API Console và toàn bộ khu vực HR/MHC.                                            |
| `MHC_MANAGER` | Chỉ `/admin/mhc` và dữ liệu sức khỏe MHC chi tiết; không vào các trang admin khác.                                                           |

- `/admin/members` cho phép ADMIN tick nhiều role và lưu; HR chỉ xem.
- Chỉ ADMIN được gọi `PATCH /api/admin/users/:id/roles`; mọi thay đổi được ghi vào `audit_logs`.
- Hệ thống chặn ADMIN tự thu hồi quyền ADMIN của mình và không cho thu hồi ADMIN cuối cùng.
- ADMIN gán trưởng CLB tại `/admin/clubs` hoặc `PATCH /api/admin/clubs/:id/leader`. Backend tự thêm role
  `CLUB_LEADER` cho tài khoản được gán; role mới có hiệu lực ở request kế tiếp.
- Thay đổi role có hiệu lực ở request kế tiếp; refresh session bị thu hồi khi mất quyền đặc quyền.
  `PATCH /api/admin/users/:id/roles` là nguồn quyết định cuối cùng: môi trường chỉ seed role khi tạo tài
  khoản mới, còn `MLG_INTERNAL_ADMIN_EMPLOYEE_CODES` chỉ cấp thêm `HR` + `ADMIN` cho tài khoản chưa bị
  ADMIN chỉnh role (ví dụ hiện tại: `MLG00890`). Khi mã bị xóa khỏi biến môi trường, các role do env cấp
  trước đó cũng bị thu hồi ở lần đăng nhập kế tiếp.

## Quản lý danh mục giao diện

- `/admin/navigation` (HR/ADMIN) cho phép ẩn/hiện và đổi thứ tự các mục sidebar nhân viên.
- Cấu hình lưu trong bảng `navigation_items`; `GET /api/navigation` trả cấu hình cho mọi user đã đăng nhập,
  `PUT /api/admin/navigation` chỉ HR/ADMIN được ghi.
- MLG Chat đang được ẩn mặc định (`chat.visible=false`) để tạm hoãn phát triển; bật lại tại trang quản lý
  danh mục khi cần.
- Ẩn mục chỉ ẩn khỏi menu, không thay đổi quyền truy cập trực tiếp vào route.

## Nguồn dữ liệu tài khoản và danh bạ

- Bảng `users` có thể chứa tài khoản MLG thật đã đăng nhập và danh bạ nhân viên đang làm việc được
  import chủ động từ `mlgapi` qua endpoint `/nhan-vien/tim-kiem`.
- Import danh bạ:
  `npm run db:import-employees -- --employee-code=MLG00890`.
  Script dùng session MLG của tài khoản được chỉ định, mặc định chỉ lấy `TrangThai=DangLamViec`.
  Tại lần kiểm tra gần nhất MLG trả 3.242 hồ sơ, trong đó 897 đang làm việc; con số có thể thay đổi.
- Nhân viên import mới có role `EMPLOYEE`, `completed_onboarding=0`; role/avatar của tài khoản đã tồn tại
  được giữ nguyên. Ảnh đại diện MLG được lấy khi nhân viên đăng nhập thật, không lưu hàng loạt base64.
- `/admin/members` và danh bạ đồng nghiệp phản ánh các tài khoản đã import, không tự đồng bộ toàn bộ
  danh bạ nếu chưa chạy script.
- Nút **Đồng bộ từ MLG** trong `/admin/mhc` chỉ kéo danh sách **hội viên Hội MHC**, không kéo toàn bộ
  danh bạ nhân viên.
- Mã dạng `ML-xxxx-xxx` chỉ là mã seed demo cũ (`ML-2022-084`, `ML-HR-001`); seed demo đã được tách
  khỏi luồng production bằng `SEED_DEMO`/`SEED_MHC_DEMO`.

## Microsoft Entra ID SSO (tùy chọn, backend)

> Giao diện `/login` hiện chỉ dùng tài khoản nội bộ (mã nhân viên + mật khẩu) và không còn hiển thị
> nút SSO. Phần dưới đây là luồng backend tùy chọn, giữ lại để bật lại sau này nếu cần.

Luồng đăng nhập thật dùng Authorization Code Flow, bật bằng cấu hình môi trường:

1. Tạo app registration trong Entra admin center, thêm redirect URI
   `https://<domain>/api/auth/microsoft/callback` (dev: `http://localhost:5180/api/auth/microsoft/callback`).
2. Cấp quyền Microsoft Graph `User.Read` (delegated) và tạo client secret.
3. Điền `MICROSOFT_TENANT_ID`, `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`,
   `MICROSOFT_REDIRECT_URI`, `APP_BASE_URL` trong `.env`.
4. Build frontend với `VITE_MICROSOFT_SSO_ENABLED=true` (biến build-time của Vite).

Máy chủ đổi code lấy access token, đọc hồ sơ qua Microsoft Graph (`/me`), đối chiếu email với bảng
`users` (không tự tạo tài khoản), cập nhật họ tên/phòng ban/chức danh rồi cấp một mã trao đổi dùng một
lần (60 giây). SPA đổi mã này tại `/login?sso_code=...` để nhận access token; access token không bao
giờ xuất hiện trên URL. Nếu app chưa được cấu hình, endpoint `start` chuyển về `/login?sso=not_configured`
và giao diện hiển thị thông báo thay vì lỗi mạng.

Trang vận hành check-in: `/admin/checkin` (HR/Admin) — nhập mã QR dạng
`mylan-connect://ticket/<id>` hoặc 12 ký tự đầu của mã vé.

## Hội MHC

Hội MHC dành cho nhân viên cần tăng cường vận động sau khám sàng lọc sức khỏe hằng năm:

- Nhân viên: `/mhc` hiển thị CLB rèn luyện, lịch tập, lịch họp Hội MHC, nhật ký tập ngoài CLB, lịch
  sử điểm danh và hồ sơ sức khỏe cá nhân. Hội viên có thể tự ghi nhận buổi tập tại nhà/ngoài CLB.
- Hội viên đang hoạt động nhưng chưa chọn CLB bị chặn tại `/mhc/select-club` cho đến khi hoàn tất
  (route guard `RequireMhcAssignment`). Nhân viên thường không bị ảnh hưởng và có thể tham gia CLB tự nguyện.
- Quản trị: `/admin/mhc` gồm 6 tab **Danh sách MHC**, **Vắng họp MHC**, **Họp Hội MHC**, **Lịch rèn
  luyện Sức khỏe**, **Tập ngoài CLB**, **Biểu đồ thống kê**; hỗ trợ thêm/sửa hội viên, phân CLB, tạo
  buổi tập, tạo buổi họp Hội, điểm danh, xem nhật ký tự tập, import CSV từ đợt sàng lọc, xuất báo cáo
  và xem nhật ký truy cập.
- Lịch cá nhân `/calendar` dùng một bộ lọc chung **CLB & MHC**: hiển thị buổi CLB (kèm badge _Bắt buộc
  MHC_ nếu `mhc_required`), buổi họp Hội MHC và các buổi tập ngoài CLB trên cùng một lịch. Dữ liệu
  `club_sessions` là nguồn chính; `mhc_meetings` và `mhc_training_logs` bổ sung hai loại hoạt động còn lại.
- Phân quyền: chỉ role **`MHC_MANAGER`** thấy lý do sức khỏe, mức rủi ro và lý do sàng lọc chi tiết.
  HR/ADMIN vẫn quản lý được hội viên nhưng dữ liệu nhạy cảm được che; mọi thao tác ghi được lưu vào
  `audit_logs`.
- Dữ liệu mẫu: `SEED_DEMO=false` và `SEED_MHC_DEMO=false` cho staging/production. Đặt `true` khi muốn
  seed dữ liệu demo cho môi trường phát triển; E2E và unit test tự bật seed riêng.
- Chuẩn bị database sạch:
  1. `npm run db:clean-demo -- --yes` — tạo backup trong `backups/` rồi xóa user/CLB/sự kiện/approval/
     bài viết/MHC demo; giữ tài khoản MLG thật và dữ liệu người dùng thật.
  2. `npm run db:import-employees -- --employee-code=MLG00890` — import danh bạ đang làm việc.
  3. Giữ `SEED_DEMO=false`, `SEED_MHC_DEMO=false` và khởi động lại API.

## Đồng bộ Hội MHC sang mlgapi

- Khi đăng nhập nội bộ, backend gọi thêm `POST https://mlgapi.mylanhosting.com/auth/login` bằng chính tài
  khoản nhân viên để lấy cặp token nghiệp vụ. Token được mã hóa AES-256-GCM và lưu server-side trong
  `mlg_sessions`; trình duyệt không nhận token MLG.
- Access token được tự refresh qua `/auth/refresh-token` khi gần hết hạn. Khóa mã hóa lấy từ
  `MLG_TOKEN_ENCRYPTION_KEY`, fallback `JWT_SECRET`.
- Đặt `MLG_MHC_SYNC_ENABLED=true` để bật ghi đồng bộ (mặc định **false** để tránh ghi thử vào hệ thống thật):
  - Hội viên + CLB/môn thể thao → `POST /hoi-mhc/upsert`.
  - Buổi tập ngoài CLB → `POST /lich-ren-luyen-suc-khoe/create`.
  - Vắng họp CLB/Hội MHC → `POST /hoi-mhc-vang-hop/create`.
  - `mlg_sync_map` giữ idempotency, tránh tạo trùng khi đồng bộ lại.
- Tài khoản bật 2FA có thể không lấy được token mlgapi ở bước đăng nhập; khi đó app vẫn đăng nhập bình
  thường nhưng sync Hội MHC tạm bỏ qua cho tới lần đăng nhập tiếp theo.

## Giải đấu nội bộ

Giải đấu là module độc lập với API MLG, lưu hoàn toàn trong database của app:

- `/tournaments` — danh sách giải; `/tournaments/new` — tạo giải; `/tournaments/:id` — đăng ký, lịch đấu và bảng xếp hạng; `/tournaments/:id/edit` — BTC sửa thông tin, ảnh bìa hoặc xóa giải.
- Phạm vi: `COMPANY` (HR/ADMIN tạo) hoặc `CLUB` (ADMIN hoặc trưởng CLB được giao tạo).
- Loại hình: `SPORTS_FESTIVAL` (Hội thao) hoặc `FOLK_GAMES` (Trò chơi nhân gian).
- Một giải có nhiều môn/trò chơi. Mỗi mục chọn `INDIVIDUAL` hoặc `TEAM`, số người/đội và thể thức:
  - `ROUND_ROBIN` — sinh toàn bộ cặp đấu vòng tròn; phù hợp khi có ít đội, dùng được cho cả Hội thao và Trò chơi nhân gian.
  - `KNOCKOUT` — sinh từng vòng loại trực tiếp; vòng sau chỉ sinh khi vòng hiện tại có đủ kết quả.
  - `GROUP_KNOCKOUT` — chia 2 bảng, đấu vòng tròn; khi xong vòng bảng chọn 4 đội vào bán kết, sau đó chung kết.
  - `SWISS` — sinh từng vòng, xếp cặp theo điểm và tránh tái đấu khi có thể.
- `SPORTS_FESTIVAL` dùng đủ 4 thể thức, mặc định `ROUND_ROBIN`.
- `FOLK_GAMES` mặc định `KNOCKOUT`, chỉ cho `KNOCKOUT` và `ROUND_ROBIN` (vòng tròn khi ít đội). API chặn `GROUP_KNOCKOUT`/`SWISS` cho loại hình này.
- Đăng ký cá nhân trực tiếp; đăng ký đội gồm tên đội, đội trưởng và mã nhân viên các thành viên. Đội trưởng/BTC có thể thêm thành viên sau.
- Mỗi môn tự đóng đăng ký khi đã sinh lịch; các môn khác trong cùng giải vẫn mở đến hạn chung.
- BTC nhập tỷ số từng trận; bảng xếp hạng dùng 3 điểm/thắng, 1 điểm/hòa, 0 điểm/thua và xếp theo hiệu số.
- Không có dữ liệu giải đấu nào được lấy từ mlgapi; các bảng `tournaments`, `tournament_sports`, `tournament_participants`, `tournament_team_members`, `tournament_matches` là nguồn duy nhất.

## Thống kê hoạt động CLB

- `/club-stats` — trang công khai cho mọi nhân viên đã đăng nhập, chỉ xem để tham khảo. Tổng hợp theo năm: số CLB, buổi sinh hoạt, lượt có mặt/vắng, nhân viên tham gia, thành viên và hội viên MHC.
- `/admin/club-stats` — cùng dữ liệu trong giao diện quản trị; HR/ADMIN thấy thêm nút tạo Hội thao/Trò chơi nhân gian.
- Nguồn dữ liệu: `club_sessions`, `session_attendance`, `club_memberships`, `mhc_club_assignments` và `tournaments`; không dùng dữ liệu từ MLG API.
- Điểm hoạt động tương đối = 5 × buổi sinh hoạt + 2 × lượt có mặt + 3 × thành viên tham gia. Dùng để xếp hạng CLB, không phải KPI lương/thưởng.
- Trang đưa ra gợi ý **Hội thao** hoặc **Trò chơi nhân gian** dựa trên nhóm CLB và số buổi hoạt động. Quyết định tổ chức vẫn thuộc HR/ADMIN.
- API công khai: `GET /api/club-activity-stats?from=...&to=...` (mọi user đã đăng nhập). API quản trị: `GET /api/admin/club-activity-stats?from=...&to=...` (HR/ADMIN).

## MLG Chat

- Trang: `/chat` (sidebar nhân viên) và panel **Đoạn chat** từ nút MLG Chat ở góc phải header.
- Panel kiểu Messenger hiển thị Mattermost trong drawer; danh sách hội thoại và trạng thái online do
  Mattermost đảm nhiệm khi iframe được phép nhúng.
- Web Chat/SSO: `https://192.168.10.7/sso`.
- Tải ứng dụng Windows: `https://192.168.10.7/download/MLG_Chat_Setup.exe`.
- Trang có CTA mở tab mới, tải `.exe`, iframe nhúng và nút toàn màn hình.
- Máy chủ Chat hiện trả `X-Frame-Options: SAMEORIGIN` và
  `Content-Security-Policy: frame-ancestors 'self'`, nên iframe sẽ bị trình duyệt chặn. Để nhúng được,
  quản trị máy chủ Chat cần bỏ `X-Frame-Options` và cho origin MLG-Connect vào CSP, ví dụ:
  `Content-Security-Policy: frame-ancestors 'self' https://<mlg-connect-origin>`.
  Nếu iframe vẫn trống sau khi mở header, kiểm tra thêm cookie phiên Mattermost/third-party cookie;
  khi đó nên dùng tab riêng hoặc ứng dụng Windows.
- Panel và trang Chat đều có cảnh báo fallback; nút **Mở tab mới** luôn hoạt động.

## Chạy thử trong mạng LAN

Vite dev server được cấu hình `host: 0.0.0.0`, API lắng nghe trên `API_PORT` (mặc định `8787`):

1. Lấy IPv4 của máy chủ trong mạng LAN, ví dụ `192.168.10.159`.
2. Thiết bị khác cùng mạng mở `http://192.168.10.159:5180`.
3. Chỉ cần mở cổng `5180`; frontend gọi `/api` và `/uploads` qua proxy của Vite.
4. Máy chủ phải bật, không sleep; tắt VPN/Cloudflare WARP nếu thiết bị không vào được IP LAN.

> Đây là môi trường **test nội bộ qua HTTP**, không dùng cho production. Mật khẩu đăng nhập MLG được gửi
> trên mạng LAN và không được mã hóa; chỉ chia sẻ URL trong mạng tin cậy. Khi triển khai thật cần HTTPS.

## Docker

```bash
JWT_SECRET="một-secret-dài-và-ngẫu-nhiên" docker compose up --build
```

Ứng dụng được phục vụ tại `http://localhost:8081`. Nginx phục vụ SPA và chuyển tiếp `/api`, `/uploads` sang API container.

Để dùng máy Ubuntu hiện tại như một server LAN thử nghiệm, chạy một lần:

```bash
npm run production:local:secure
```

Lệnh này tạo JWT secret và mật khẩu PostgreSQL ngẫu nhiên, chỉ lưu trong `.env`, cập nhật tài khoản
database hiện có và khởi động lại API/web. Không đưa `.env` vào Git.

CI tại `.github/workflows/ci.yml` chạy typecheck, lint, format check, toàn bộ test, frontend build và API build trên mỗi push/pull request.

Tài khoản seed phát triển:

- Nhân viên demo: `ML-2022-084` — đồng thời là hội viên MHC **chưa chọn CLB**, lần đăng nhập đầu sẽ vào
  `/mhc/select-club` để chọn CLB bắt buộc. Đây là tài khoản seed nội bộ, không phải mã MLG thật.
- HR demo: `ML-HR-001` — có role `MHC_MANAGER`, thấy đầy đủ dữ liệu sức khỏe trong `/admin/mhc`. Đây là
  tài khoản seed nội bộ, không phải mã MLG thật.
- Hội viên MHC demo dùng đúng mã MLG thật: `MLG00033`, `MLG00060`, `MLG00532`, `MLG00179`.
- Tài khoản thật dùng để kiểm thử đăng nhập/admin: `MLG00890` (mật khẩu do người vận hành giữ, không lưu
  trong repo). Các mã `ML-*` phía trên chỉ tồn tại trong dữ liệu seed; database cũ được tự đổi bốn mã
  hội viên MHC sang mã MLG khi API khởi động.

`JWT_SECRET` trong `.env.example` chỉ là placeholder; bắt buộc thay bằng secret mạnh khi triển khai.
Đặt `COOKIE_SECURE=true` khi production chạy qua HTTPS; môi trường localhost HTTP giữ giá trị `false`.

## Vai trò của UI_UX

- `UI_UX/` chứa toàn bộ thiết kế: mỗi màn hình có thể gồm `screen.png`, `code.html`, `DESIGN.md`.
- Thứ tự ưu tiên: **screen.png** (bố cục) → **DESIGN.md** (design language) → **code.html** (tham khảo kích thước/nội dung).
- `UI_UX/00. Brand Assets/` là nguồn asset — đã copy bản production vào `public/assets/brand/`.

## Quy tắc không chỉnh sửa source design

- **Không chỉnh sửa, đổi tên, tối ưu hay ghi đè** bất kỳ file nào trong `UI_UX/`.
- **Không sửa** `data_old/`.
- Không sao chép nguyên `code.html` (Google Stitch xuất) vào ứng dụng — chỉ tham khảo.
- Không dùng URL ảnh từ Google Stitch / `googleusercontent`.
- Không đưa API key/bí mật vào frontend.
- Thuật ngữ bắt buộc: **"Lời cảm ơn"** (không "Kudos"), **"Điểm gắn kết"** (không "Điểm văn hóa").
- Dữ liệu mẫu dùng năm **2026**.

## Milestone hiện tại

- [x] **M1 — Foundation:** tooling, design tokens, typography local, UI primitives, layout shells, router skeleton, `/dev/ui`, tests nền móng.
- [x] M2 — Auth & onboarding (mock SSO), Employee shell hoàn chỉnh
- [x] M3 — Sự kiện: khám phá, chi tiết, đăng ký, waitlist, vé QR
- [x] M4 — CLB & Lịch
- [x] M5 — Cộng đồng, hồ sơ, lời cảm ơn, thông báo, tìm kiếm
- [x] M6 — Admin
- [x] M7 — API cutover: tìm kiếm, danh bạ đồng nghiệp, onboarding, check-in, dashboard/reports nối REST API; Microsoft Entra ID SSO triển khai theo cấu hình.
  - Còn cần credential tenant thật để kiểm thử SSO end-to-end và consent của quản trị Entra.
- [x] M8 — Hội MHC: hội viên, bắt buộc chọn CLB, lịch rèn luyện, điểm danh/vắng họp, báo cáo, import/export, phân quyền `MHC_MANAGER` và che dữ liệu sức khỏe.
- [x] M9 — Vận hành thật: đăng nhập nội bộ MLG (+2FA), avatar thật từ MLG, tự đổi ảnh đại diện/ảnh bìa, phiên `mlgapi` mã hóa/refresh, đồng bộ hội viên MHC, quản lý vai trò nâng cao và màn hình `/my-club` cho trưởng CLB.
- [x] M10 — Giải đấu nội bộ: giải công ty/CLB, nhiều môn, cá nhân/đội, 4 thể thức, sinh lịch, nhập tỷ số và bảng xếp hạng.

## Technical debt đã biết

1. **Tối ưu asset:** ảnh brand đã chuyển sang WebP (10,1 MB → ~426 KB, giữ `logo-mark.png` cho favicon); có thể bổ sung `srcset`/thumbnail responsive cho màn hình nhỏ.
2. **Thuật ngữ design source:** nhiều `code.html` của Stitch còn dùng "Điểm văn hóa"/"Kudos" — khi dựng màn hình M2–M6 phải chuẩn hóa theo quy tắc.
3. **Màu primary lệch:** token M3 trong DESIGN.md (`#B0242C`) khác prose (`#E84D4F`) — M1 dùng bảng tokens được duyệt; cần chốt khi dựng màn hình thật.
4. **SSO cần cấu hình thật:** code đã sẵn sàng nhưng chưa có tenant/client secret để chạy thử với Microsoft 365 của Mỹ Lan.
5. **Đồng bộ dữ liệu seed:** `registered_count` trong bảng `events` là số liệu tổng hợp; bảng `registrations` chỉ chứa các đăng ký phát sinh qua API. Dashboard dùng cả hai nguồn nên cần backfill khi cutover dữ liệu thật.
6. **Dữ liệu sức khỏe MHC:** bản demo lưu lý do sàng lọc trong `mhc_screening_records`. Khi triển khai thật cần chốt chính sách dữ liệu y tế, mã hóa at-rest, thời hạn lưu và tích hợp với hệ thống khám sức khỏe thay vì lưu chẩn đoán trực tiếp.
7. Chưa có Storybook, visual regression; bộ test chạy tuần tự giới hạn 2 worker để ổn định trên Windows/CI.
