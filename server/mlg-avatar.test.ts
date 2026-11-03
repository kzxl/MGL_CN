// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { normalizeMlgImage } from './mlg-avatar.js'

describe('normalizeMlgImage', () => {
  it('chuyển ảnh hex từ mlgauth thành data URL JPEG', () => {
    expect(normalizeMlgImage('0xFFD8FFE000104A4649460001')).toBe(
      'data:image/jpeg;base64,/9j/4AAQSkZJRgAB',
    )
  })

  it('chuyển ảnh base64 từ mlgapi thành data URL', () => {
    expect(normalizeMlgImage('/9j/4AAQSkZJRgAB')).toBe('data:image/jpeg;base64,/9j/4AAQSkZJRgAB')
  })

  it('bỏ qua dữ liệu rỗng, sai định dạng hoặc SVG', () => {
    expect(normalizeMlgImage('')).toBeUndefined()
    expect(normalizeMlgImage('không-phải-ảnh')).toBeUndefined()
    expect(normalizeMlgImage('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=')).toBeUndefined()
  })
})
