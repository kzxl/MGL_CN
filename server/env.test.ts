// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { assertValidServerEnv } from './env.js'

const keys = ['NODE_ENV', 'JWT_SECRET', 'MLG_TOKEN_ENCRYPTION_KEY', 'ALLOW_MOCK_LOGIN'] as const
const strongSecret = 'a'.repeat(40)

function withEnv(
  values: Partial<Record<(typeof keys)[number], string | undefined>>,
  run: () => void,
) {
  const previous = new Map(keys.map((key) => [key, process.env[key]]))
  for (const key of keys) {
    const value = values[key]
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  try {
    run()
  } finally {
    for (const key of keys) {
      const value = previous.get(key)
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
}

describe('assertValidServerEnv', () => {
  it('chấp nhận development khi JWT_SECRET đủ mạnh', () => {
    withEnv(
      {
        NODE_ENV: 'development',
        JWT_SECRET: strongSecret,
        MLG_TOKEN_ENCRYPTION_KEY: undefined,
        ALLOW_MOCK_LOGIN: undefined,
      },
      () => expect(() => assertValidServerEnv()).not.toThrow(),
    )
  })

  it('từ chối khi thiếu JWT_SECRET', () => {
    withEnv({ NODE_ENV: 'development', JWT_SECRET: undefined }, () =>
      expect(() => assertValidServerEnv()).toThrow(/JWT_SECRET/),
    )
  })

  it('từ chối JWT_SECRET ngắn hơn 32 ký tự', () => {
    withEnv({ NODE_ENV: 'development', JWT_SECRET: 'short-secret' }, () =>
      expect(() => assertValidServerEnv()).toThrow(/JWT_SECRET/),
    )
  })

  it('từ chối JWT_SECRET là giá trị mặc định công khai', () => {
    withEnv({ NODE_ENV: 'development', JWT_SECRET: 'development-only-change-me' }, () =>
      expect(() => assertValidServerEnv()).toThrow(/JWT_SECRET/),
    )
  })

  it('production bắt buộc MLG_TOKEN_ENCRYPTION_KEY đủ mạnh', () => {
    withEnv(
      { NODE_ENV: 'production', JWT_SECRET: strongSecret, MLG_TOKEN_ENCRYPTION_KEY: undefined },
      () => expect(() => assertValidServerEnv()).toThrow(/MLG_TOKEN_ENCRYPTION_KEY/),
    )
    withEnv(
      { NODE_ENV: 'production', JWT_SECRET: strongSecret, MLG_TOKEN_ENCRYPTION_KEY: 'short' },
      () => expect(() => assertValidServerEnv()).toThrow(/MLG_TOKEN_ENCRYPTION_KEY/),
    )
    withEnv(
      {
        NODE_ENV: 'production',
        JWT_SECRET: strongSecret,
        MLG_TOKEN_ENCRYPTION_KEY: strongSecret,
      },
      () => expect(() => assertValidServerEnv()).not.toThrow(),
    )
  })

  it('từ chối ALLOW_MOCK_LOGIN ngoài development/test', () => {
    withEnv(
      {
        NODE_ENV: 'production',
        JWT_SECRET: strongSecret,
        MLG_TOKEN_ENCRYPTION_KEY: strongSecret,
        ALLOW_MOCK_LOGIN: 'true',
      },
      () => expect(() => assertValidServerEnv()).toThrow(/ALLOW_MOCK_LOGIN/),
    )
  })
})
