import { describe, expect, it } from 'vitest'
import { authCookieName, serverSupabaseUrl } from './urls'

describe('serverSupabaseUrl', () => {
  it('uses the public URL unless an internal one is set', () => {
    expect(serverSupabaseUrl('http://127.0.0.1:54321', undefined)).toBe('http://127.0.0.1:54321')
    expect(serverSupabaseUrl('http://127.0.0.1:54321', 'http://host.docker.internal:54321')).toBe(
      'http://host.docker.internal:54321',
    )
  })
})

describe('authCookieName', () => {
  it('matches the name supabase-js derives from the public URL', () => {
    expect(authCookieName('http://127.0.0.1:54321')).toBe('sb-127-auth-token')
    expect(authCookieName('https://abcd.supabase.co')).toBe('sb-abcd-auth-token')
  })
})
