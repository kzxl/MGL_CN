import { fileURLToPath, URL } from 'node:url'

import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'

const apiProxyTarget = process.env.E2E_API_URL ?? 'http://localhost:8787'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 5180,
    strictPort: true,
    watch: {
      ignored: [
        '**/*.sqlite*',
        '**/*.tar.gz',
        '**/uploads/**',
        '**/dist-server/**',
      ],
    },
    proxy: {
      '/api': apiProxyTarget,
      '/uploads': apiProxyTarget,
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    clearMocks: true,
    // Playwright specs chạy bằng runner riêng; không để Vitest thu thập nhầm.
    include: ['src/**/*.test.{ts,tsx}', 'server/**/*.test.ts'],
    // Mock service có delay mạng 250–800ms mỗi lượt — các test đi qua
    // nhiều query/mutation liên tiếp cần ngân sách thời gian lớn hơn 5s mặc định.
    testTimeout: 15000,
    hookTimeout: 10000,
    // jsdom + nhiều mock service delay: giới hạn worker để tránh CPU contention
    // làm findBy/waitFor vượt ngân sách trên máy Windows/CI ít nhân.
    maxWorkers: 2,
  },
})
