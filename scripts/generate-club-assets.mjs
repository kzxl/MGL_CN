import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const projectRoot = resolve(import.meta.dirname, '..')
const outputDir = join(projectRoot, 'public', 'assets', 'clubs')
const iconDir = join(projectRoot, 'node_modules', 'lucide-react', 'dist', 'esm', 'icons')
mkdirSync(outputDir, { recursive: true })

const clubs = [
  {
    slug: 'cau-long-my-lan',
    icon: 'feather',
    title1: 'CLB CẦU LÔNG',
    title2: 'MỸ LAN',
    short: 'CẦU LÔNG',
    subtitle: 'Chơi khỏe mỗi ngày',
    category: 'THỂ THAO',
    from: '#17324d',
    to: '#2a9d8f',
    accent: '#f2c14e',
  },
  {
    slug: 'bong-da-my-lan',
    icon: 'goal',
    title1: 'CLB BÓNG ĐÁ',
    title2: 'MỸ LAN',
    short: 'BÓNG ĐÁ',
    subtitle: 'Tinh thần đồng đội trên sân',
    category: 'THỂ THAO',
    from: '#123b2a',
    to: '#2a9d8f',
    accent: '#f2c14e',
  },
  {
    slug: 'chay-bo-di-bo-my-lan',
    icon: 'footprints',
    title1: 'CHẠY BỘ',
    title2: '& ĐI BỘ',
    short: 'CHẠY BỘ',
    subtitle: 'Mỗi bước chân, một kết nối',
    category: 'THỂ THAO',
    from: '#8f1d24',
    to: '#e84d4f',
    accent: '#ffe1c9',
  },
  {
    slug: 'sach-tra-my-lan',
    icon: 'book-open',
    title1: 'CLB SÁCH & TRÀ',
    title2: 'MỸ LAN',
    short: 'SÁCH & TRÀ',
    subtitle: 'Đọc chậm, nghĩ sâu, kết nối dài lâu',
    category: 'HỌC TẬP',
    from: '#4d2f20',
    to: '#a8763e',
    accent: '#f2c14e',
  },
  {
    slug: 'thien-nguyen-song-xanh',
    icon: 'heart-handshake',
    title1: 'THIỆN NGUYỆN',
    title2: '& SỐNG XANH',
    short: 'SỐNG XANH',
    subtitle: 'Lan tỏa điều tốt đẹp',
    category: 'THIỆN NGUYỆN',
    from: '#145c4f',
    to: '#59b89f',
    accent: '#e9f7ef',
  },
  {
    slug: 'nhiep-anh-truyen-thong',
    icon: 'camera',
    title1: 'NHIẾP ẢNH',
    title2: '& TRUYỀN THÔNG',
    short: 'NHIẾP ẢNH',
    subtitle: 'Lưu giữ khoảnh khắc Mỹ Lan',
    category: 'NGHỆ THUẬT',
    from: '#1a2238',
    to: '#5b4b8a',
    accent: '#f2c14e',
  },
]

const iconCache = new Map()

async function loadIcon(name) {
  if (!iconCache.has(name)) {
    const module = await import(pathToFileURL(join(iconDir, `${name}.mjs`)).href)
    const nodes = module.__iconData.node
    iconCache.set(
      name,
      nodes
        .map(([tag, attributes]) => {
          const attrs = Object.entries(attributes)
            .filter(([key]) => key !== 'key')
            .map(([key, value]) => `${key}="${String(value).replaceAll('"', '&quot;')}"`)
            .join(' ')
          return `<${tag} ${attrs} />`
        })
        .join(''),
    )
  }
  return iconCache.get(name)
}

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

function iconGroup(name, transform, opacity = 1, strokeWidth = 1.6) {
  return `<g transform="${transform}" fill="none" stroke="#ffffff" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}">${name}</g>`
}

function coverSvg(club, iconMarkup) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720" role="img" aria-label="${escapeXml(`${club.title1} ${club.title2}`)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${club.from}" />
      <stop offset="1" stop-color="${club.to}" />
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="${club.accent}" stop-opacity="0.32" />
      <stop offset="1" stop-color="${club.accent}" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="1280" height="720" fill="url(#bg)" />
  <circle cx="1120" cy="110" r="320" fill="url(#glow)" />
  <circle cx="1080" cy="120" r="250" fill="#ffffff" opacity="0.055" />
  <circle cx="1030" cy="610" r="190" fill="${club.accent}" opacity="0.1" />
  <path d="M0 560C230 455 370 660 650 560C850 490 1040 500 1280 610V720H0Z" fill="#ffffff" opacity="0.06" />
  ${iconGroup(iconMarkup, 'translate(850 165) scale(9.6)', 0.16, 1.45)}
  <g transform="translate(88 88)">
    <rect width="94" height="94" rx="24" fill="#ffffff" opacity="0.14" />
    ${iconGroup(iconMarkup, 'translate(22 22) scale(2.1)', 1, 1.6)}
  </g>
  <text x="88" y="302" fill="${club.accent}" font-family="Arial, Helvetica, sans-serif" font-size="21" font-weight="700" letter-spacing="6">MỸ LAN CONNECT</text>
  <text x="88" y="402" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="78" font-weight="700">${escapeXml(club.title1)}</text>
  <text x="88" y="492" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="78" font-weight="700">${escapeXml(club.title2)}</text>
  <text x="88" y="558" fill="#ffffff" fill-opacity="0.82" font-family="Arial, Helvetica, sans-serif" font-size="27">${escapeXml(club.subtitle)}</text>
  <g transform="translate(88 596)">
    <rect width="220" height="42" rx="21" fill="${club.accent}" />
    <text x="110" y="27" text-anchor="middle" fill="#17324d" font-family="Arial, Helvetica, sans-serif" font-size="17" font-weight="700" letter-spacing="1.5">${escapeXml(club.category)}</text>
  </g>
</svg>`
}

function logoSvg(club, iconMarkup) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512" role="img" aria-label="Logo ${escapeXml(`${club.title1} ${club.title2}`)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${club.from}" />
      <stop offset="1" stop-color="${club.to}" />
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="116" fill="url(#bg)" />
  <circle cx="430" cy="74" r="150" fill="#ffffff" opacity="0.07" />
  <circle cx="78" cy="456" r="120" fill="${club.accent}" opacity="0.12" />
  ${iconGroup(iconMarkup, 'translate(112 86) scale(12)', 1, 1.5)}
  <rect x="56" y="404" width="400" height="58" rx="29" fill="#ffffff" opacity="0.16" />
  <text x="256" y="441" text-anchor="middle" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="25" font-weight="700" letter-spacing="1">MỸ LAN · ${escapeXml(club.short)}</text>
</svg>`
}

for (const club of clubs) {
  const iconMarkup = await loadIcon(club.icon)
  writeFileSync(join(outputDir, `${club.slug}-cover.svg`), coverSvg(club, iconMarkup))
  writeFileSync(join(outputDir, `${club.slug}-logo.svg`), logoSvg(club, iconMarkup))
  process.stdout.write(`Generated ${club.slug}\n`)
}
