import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Unit/UI tests remain deterministic and never depend on a separately running API.
vi.stubEnv('VITE_DATA_SOURCE', 'mock')
// Bí mật giả lập đủ mạnh để server test không dùng giá trị mặc định công khai.
vi.stubEnv('NODE_ENV', 'test')
vi.stubEnv('JWT_SECRET', 'test-jwt-secret-0123456789abcdef0123456789')
vi.stubEnv('MLG_TOKEN_ENCRYPTION_KEY', 'test-mlg-key-0123456789abcdef0123456789abcdef')
vi.stubEnv('ALLOW_MOCK_LOGIN', 'true')

// Mock service có delay mạng 120–800ms mỗi lượt. Trên Windows/CI chậm, ngân sách
// 1s mặc định của findBy/waitFor không đủ cho luồng nhiều query liên tiếp.
configure({ asyncUtilTimeout: 5000 })

afterEach(() => {
  cleanup()
})
