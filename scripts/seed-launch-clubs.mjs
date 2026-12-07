import { DatabaseSync } from 'node:sqlite'

const database = new DatabaseSync(process.env.DATABASE_PATH ?? 'mylan-connect.sqlite')
const now = new Date().toISOString()
const clubs = [
  {
    id: 'cau-long-my-lan',
    name: 'CLB Cầu lông Mỹ Lan',
    category: 'SPORT',
    description:
      'Sân chơi cầu lông sau giờ làm, phù hợp mọi trình độ. Duy trì lịch sinh hoạt hằng tuần và kết nối các khối văn phòng, kỹ thuật, sản xuất.',
    mhcEligible: 1,
  },
  {
    id: 'bong-da-my-lan',
    name: 'CLB Bóng đá Mỹ Lan',
    category: 'SPORT',
    description:
      'Bóng đá phong trào dành cho cán bộ nhân viên; sinh hoạt định kỳ, giao lưu giữa các khối và tham gia giải bóng đá nội bộ Mỹ Lan.',
    mhcEligible: 1,
  },
  {
    id: 'chay-bo-di-bo-my-lan',
    name: 'CLB Chạy bộ & Đi bộ Mỹ Lan',
    category: 'SPORT',
    description:
      'Chạy bộ và đi bộ nhóm với lộ trình linh hoạt, phù hợp người mới. Hướng tới sức khỏe bền vững và đồng hành cùng các chiến dịch thiện nguyện.',
    mhcEligible: 1,
  },
  {
    id: 'sach-tra-my-lan',
    name: 'CLB Sách & Trà Mỹ Lan',
    category: 'LEARNING',
    description:
      'Không gian đọc sách, chia sẻ kiến thức và trò chuyện nhẹ nhàng sau giờ làm. Sinh hoạt hằng tháng theo chủ đề và kết nối nhiều phòng ban.',
    mhcEligible: 0,
  },
  {
    id: 'thien-nguyen-song-xanh',
    name: 'CLB Thiện nguyện & Sống xanh',
    category: 'VOLUNTEER',
    description:
      'Kết nối đồng nghiệp qua hoạt động thiện nguyện, sống xanh, trồng cây và hỗ trợ cộng đồng địa phương.',
    mhcEligible: 0,
  },
  {
    id: 'nhiep-anh-truyen-thong',
    name: 'CLB Nhiếp ảnh & Truyền thông',
    category: 'ART',
    description:
      'Ghi lại khoảnh khắc sự kiện, học hỏi kỹ thuật nhiếp ảnh và cùng sản xuất nội dung truyền thông cho các hoạt động nội bộ Mỹ Lan.',
    mhcEligible: 0,
  },
]

const upsert = database.prepare(`
  INSERT INTO clubs
    (id,name,category,description,leader_name,member_count,status,mhc_eligible,image_url,logo_url)
  VALUES (?,?,?,?,?,?,?,?,?,?)
  ON CONFLICT(id) DO UPDATE SET
    name=excluded.name,
    category=excluded.category,
    description=excluded.description,
    status='ACTIVE',
    mhc_eligible=excluded.mhc_eligible,
    image_url=excluded.image_url,
    logo_url=excluded.logo_url
`)

for (const club of clubs) {
  upsert.run(
    club.id,
    club.name,
    club.category,
    club.description,
    'Chưa phân công',
    0,
    'ACTIVE',
    club.mhcEligible,
    `/assets/clubs/${club.id}-cover.svg`,
    `/assets/clubs/${club.id}-logo.svg`,
  )
  process.stdout.write(`Upserted ${club.name}\n`)
}

const total = database.prepare("SELECT COUNT(*) AS count FROM clubs WHERE status='ACTIVE'").get()
process.stdout.write(`Active clubs: ${total.count} (${now})\n`)
database.close()
