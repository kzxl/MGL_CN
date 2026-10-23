# Mỹ Lan Connect

Nền tảng cộng đồng nội bộ dành cho nhân viên Mỹ Lan Group — khám phá sự kiện, tham gia câu lạc bộ, quản lý lịch cá nhân, theo dõi hoạt động cộng đồng, gửi lời cảm ơn và ghi nhận đóng góp.

## Mục tiêu dự án

- **Employee-facing:** đăng nhập SSO, onboarding, trang chủ cá nhân hóa, khám phá & đăng ký sự kiện, danh sách chờ, vé QR check-in, câu lạc bộ, lịch cá nhân, cộng đồng & recap, tìm kiếm toàn cục, thông báo, hồ sơ & thành tích, đề xuất thành lập CLB.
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
| Fonts         | @fontsource (Be Vietnam Pro, Manrope) — local, không Google Fonts CDN            |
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

| Script                 | Mô tả                                              |
| ---------------------- | -------------------------------------------------- |
| `npm run dev`          | Dev server                                         |
| `npm run dev:api`      | API server với chế độ watch                        |
| `npm run start:api`    | Chạy API server                                    |
| `npm run build`        | Typecheck rồi build production                     |
| `npm run typecheck`    | Kiểm tra type (`tsc --noEmit`)                     |
| `npm run lint`         | ESLint                                             |
| `npm run format`       | Prettier format toàn bộ                            |
| `npm run format:check` | Prettier check                                     |
| `npm test`             | Vitest watch                                       |
| `npm run test:run`     | Vitest run một lần                                 |
| `npm run verify`       | typecheck + lint + format:check + test:run + build |

Trang QA design system: `/dev/ui` (chỉ development, không đưa vào navigation production).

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

- `POST /api/auth/mock-login` — đăng nhập môi trường phát triển bằng mã nhân viên.
- `POST /api/auth/refresh` — xoay refresh token HttpOnly và cấp access token mới.
- `POST /api/auth/logout` — thu hồi refresh session hiện tại.
- `GET /api/events` và `GET /api/events/:id` — dữ liệu sự kiện đã bảo vệ bằng JWT.
- `POST /api/events` — HR/Admin tạo sự kiện, validate payload bằng Zod.
- `POST /api/events/:id/register` — đăng ký idempotent, chống đăng ký trùng.
- `GET /api/admin/approvals` — danh sách yêu cầu chờ duyệt.
- `PATCH /api/admin/approvals/:id` — HR/Admin duyệt hoặc từ chối.
- `POST /api/admin/uploads/images` — upload JPEG/PNG/WebP tối đa 5 MB, kiểm tra MIME và chữ ký file.
- `POST /api/auth/onboarding` — lưu sở thích/khung giờ/thông báo, tự động ghi danh CLB đã chọn và đánh dấu hoàn tất onboarding.
- `GET /api/search?q=...` — tìm kiếm toàn cục trên sự kiện, CLB, bài viết cộng đồng và đồng nghiệp.
- `GET /api/users/colleagues?q=...` — danh bạ đồng nghiệp (loại tài khoản hiện tại) cho luồng gửi Lời cảm ơn.
- `POST /api/admin/checkin` — quét/nhập mã QR để check-in, chặn quét trùng và vé đã hủy; HR/Admin.
- `POST /api/registrations/:id/checkin` — check-in theo ID vé cho quầy vận hành.
- `GET /api/admin/metrics` — KPI, xu hướng 8 tuần, tỷ lệ theo khối ban, CLB nổi bật và hàng đợi phê duyệt.
- `GET /api/admin/reports` và `GET /api/admin/reports/export` — báo cáo JSON và xuất CSV từ dữ liệu thật.
- `GET /api/auth/microsoft/status|start|callback`, `POST /api/auth/microsoft/exchange` — Microsoft Entra ID Authorization Code Flow.

Access token hết hạn sau 15 phút; refresh token xoay vòng sau mỗi lần sử dụng và hết hạn sau 7 ngày. Các endpoint đăng nhập/OTP bị giới hạn 5 lần trong 15 phút theo IP, endpoint và mã nhân viên.
`mock-login` và OTP mô phỏng bị chặn khi `NODE_ENV=production` (trừ khi đặt `ALLOW_MOCK_LOGIN=true`); production phải dùng Microsoft SSO.

Database có bảng `schema_migrations`; PostgreSQL/SQLite hiện mang schema version `4` (check-in, onboarding
data và mã trao đổi SSO). Dữ liệu PostgreSQL và ảnh upload được đặt ngoài container bằng Docker volume.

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

Các migration PostgreSQL nằm trong `deploy/postgres/` (version 4 gồm check-in, onboarding data và mã
trao đổi SSO). Lệnh import chạy trong transaction, xóa dữ liệu nghiệp vụ PostgreSQL hiện tại rồi sao
chép toàn bộ dữ liệu SQLite. `verify-parity` dùng trước khi cutover hoặc sau một lần import; không
dùng nó để so sánh sau khi PostgreSQL đã nhận dữ liệu mới từ ứng dụng. Không dùng mật khẩu mặc định
khi triển khai production.

Container API trỏ `DATABASE_PATH=/data/mylan-connect.sqlite`; để import, đặt file SQLite vào volume
`mylan-data` (mount tại `/data`) hoặc dùng `docker compose cp ./mylan-connect.sqlite api:/data/mylan-connect.sqlite`.

Container API tự chạy migration có advisory lock trước khi mở HTTP server. Web chỉ khởi động sau khi
API vượt qua healthcheck, vì vậy một bản deploy có migration lỗi sẽ không nhận traffic như bình thường.

## Microsoft Entra ID SSO

Luồng đăng nhập thật dùng Authorization Code Flow, bật bằng cấu hình môi trường:

1. Tạo app registration trong Entra admin center, thêm redirect URI
   `https://<domain>/api/auth/microsoft/callback` (dev: `http://localhost:5173/api/auth/microsoft/callback`).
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

- Nhân viên: `ML-2022-084`
- HR: `ML-HR-001`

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

## Technical debt đã biết

1. **Tối ưu asset:** ảnh brand đã chuyển sang WebP (10,1 MB → ~426 KB, giữ `logo-mark.png` cho favicon); có thể bổ sung `srcset`/thumbnail responsive cho màn hình nhỏ.
2. **Thuật ngữ design source:** nhiều `code.html` của Stitch còn dùng "Điểm văn hóa"/"Kudos" — khi dựng màn hình M2–M6 phải chuẩn hóa theo quy tắc.
3. **Màu primary lệch:** token M3 trong DESIGN.md (`#B0242C`) khác prose (`#E84D4F`) — M1 dùng bảng tokens được duyệt; cần chốt khi dựng màn hình thật.
4. **SSO cần cấu hình thật:** code đã sẵn sàng nhưng chưa có tenant/client secret để chạy thử với Microsoft 365 của Mỹ Lan.
5. **Đồng bộ dữ liệu seed:** `registered_count` trong bảng `events` là số liệu tổng hợp; bảng `registrations` chỉ chứa các đăng ký phát sinh qua API. Dashboard dùng cả hai nguồn nên cần backfill khi cutover dữ liệu thật.
6. Chưa có Storybook, visual regression; bộ test chạy tuần tự giới hạn 2 worker để ổn định trên Windows/CI.
