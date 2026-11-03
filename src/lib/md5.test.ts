import { describe, expect, it } from 'vitest'

import { md5Hex } from '@/lib/md5'

describe('md5Hex', () => {
  it.each([
    ['', 'd41d8cd98f00b204e9800998ecf8427e'],
    ['abc', '900150983cd24fb0d6963f7d28e17f72'],
    ['123456', 'e10adc3949ba59abbe56e057f20f883e'],
    ['Mật khẩu', '3a66486f07f399ffaa75e5967c0f4174'],
  ])('băm %j đúng chuẩn MD5', (input, expected) => {
    expect(md5Hex(input)).toBe(expected)
  })
})
