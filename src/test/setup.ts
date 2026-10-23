import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Unit/UI tests remain deterministic and never depend on a separately running API.
vi.stubEnv('VITE_DATA_SOURCE', 'mock')

// Mock service có delay mạng 120–800ms mỗi lượt. Trên Windows/CI chậm, ngân sách
// 1s mặc định của findBy/waitFor không đủ cho luồng nhiều query liên tiếp.
configure({ asyncUtilTimeout: 5000 })

afterEach(() => {
  cleanup()
})
