import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { parseEnv } from './parse-env'

const schema = z.object({ URL: z.url(), KEY: z.string().min(1) })

describe('parseEnv', () => {
  it('returns typed values when valid', () => {
    expect(parseEnv(schema, { URL: 'http://127.0.0.1:54321', KEY: 'k' })).toEqual({
      URL: 'http://127.0.0.1:54321',
      KEY: 'k',
    })
  })

  it('lists every invalid variable in one error', () => {
    expect(() => parseEnv(schema, { URL: 'not a url' })).toThrowError(/URL:[\s\S]*KEY:/)
  })
})
