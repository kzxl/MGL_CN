import { describe, expect, it } from 'vitest'

import { decryptToken, encryptToken } from './token-vault.js'

describe('token vault', () => {
  it('mã hóa và giải mã token, ciphertext không chứa plaintext', () => {
    const plaintext = 'mlg-access-token-secret'
    const encrypted = encryptToken(plaintext)
    expect(encrypted).not.toContain(plaintext)
    expect(encrypted.split('.')).toHaveLength(4)
    expect(decryptToken(encrypted)).toBe(plaintext)
  })

  it('từ chối ciphertext hỏng hoặc sai định dạng', () => {
    expect(decryptToken('')).toBeUndefined()
    expect(decryptToken('not-a-token')).toBeUndefined()
    expect(decryptToken('v1.a.b.c')).toBeUndefined()
    const encrypted = encryptToken('abc')
    const parts = encrypted.split('.')
    parts[3] = Buffer.from('tampered').toString('base64url')
    expect(decryptToken(parts.join('.'))).toBeUndefined()
  })

  it('báo lỗi khi không có khóa mã hóa nào', () => {
    const previousKey = process.env.MLG_TOKEN_ENCRYPTION_KEY
    const previousJwt = process.env.JWT_SECRET
    try {
      delete process.env.MLG_TOKEN_ENCRYPTION_KEY
      delete process.env.JWT_SECRET
      expect(() => encryptToken('abc')).toThrow(/MLG_TOKEN_ENCRYPTION_KEY/)
      expect(decryptToken('v1.a.b.c')).toBeUndefined()
    } finally {
      if (previousKey === undefined) delete process.env.MLG_TOKEN_ENCRYPTION_KEY
      else process.env.MLG_TOKEN_ENCRYPTION_KEY = previousKey
      if (previousJwt === undefined) delete process.env.JWT_SECRET
      else process.env.JWT_SECRET = previousJwt
    }
  })

  it('vẫn giải mã được token cũ đã mã hóa bằng JWT_SECRET', () => {
    const previousKey = process.env.MLG_TOKEN_ENCRYPTION_KEY
    const previousJwt = process.env.JWT_SECRET
    try {
      delete process.env.MLG_TOKEN_ENCRYPTION_KEY
      process.env.JWT_SECRET = 'legacy-jwt-secret-0123456789abcdef'
      const legacyCiphertext = encryptToken('legacy-token')
      process.env.MLG_TOKEN_ENCRYPTION_KEY = 'dedicated-key-0123456789abcdef012345'
      expect(decryptToken(legacyCiphertext)).toBe('legacy-token')
    } finally {
      if (previousKey === undefined) delete process.env.MLG_TOKEN_ENCRYPTION_KEY
      else process.env.MLG_TOKEN_ENCRYPTION_KEY = previousKey
      if (previousJwt === undefined) delete process.env.JWT_SECRET
      else process.env.JWT_SECRET = previousJwt
    }
  })
})
