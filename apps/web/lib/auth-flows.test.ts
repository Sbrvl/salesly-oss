import { describe, expect, it, vi } from 'vitest'
import { authCookieNames, endSession, ensureGuestSession, requestEmailLink } from './auth-flows'

const ok = { error: null }
const claims = (isAnonymous: boolean | null) => async () => ({
  data: isAnonymous === null ? null : { claims: { is_anonymous: isAnonymous } },
})

const pending = { data: { user: { email: '' } }, error: null }

describe('requestEmailLink', () => {
  it('links the email to a guest instead of creating a new user', async () => {
    const auth = {
      getClaims: claims(true),
      updateUser: vi.fn(async () => pending),
      signInWithOtp: vi.fn(async () => ok),
      refreshSession: vi.fn(async () => ok),
    }
    const result = await requestEmailLink(auth, 'a@b.co', 'https://app.test/auth/callback')
    expect(result).toEqual({ error: null, linkedGuest: true, saved: false })
    expect(auth.updateUser).toHaveBeenCalledWith(
      { email: 'a@b.co' },
      { emailRedirectTo: 'https://app.test/auth/callback' },
    )
    expect(auth.signInWithOtp).not.toHaveBeenCalled()
  })

  it('reports the email as saved when the project needs no confirmation', async () => {
    const auth = {
      getClaims: claims(true),
      updateUser: vi.fn(async () => ({ data: { user: { email: 'a@b.co' } }, error: null })),
      signInWithOtp: vi.fn(async () => ok),
      refreshSession: vi.fn(async () => ok),
    }
    expect((await requestEmailLink(auth, 'a@b.co', 'https://app.test/cb')).saved).toBe(true)
    expect(auth.refreshSession).toHaveBeenCalledOnce()
  })

  it('sends a sign-in link to a signed-out visitor', async () => {
    const auth = {
      getClaims: claims(null),
      updateUser: vi.fn(async () => pending),
      signInWithOtp: vi.fn(async () => ok),
      refreshSession: vi.fn(async () => ok),
    }
    const result = await requestEmailLink(auth, 'a@b.co', 'https://app.test/cb')
    expect(result.linkedGuest).toBe(false)
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'a@b.co',
      options: { emailRedirectTo: 'https://app.test/cb' },
    })
    expect(auth.updateUser).not.toHaveBeenCalled()
  })
})

describe('ensureGuestSession', () => {
  it('reuses an existing session', async () => {
    const auth = { getClaims: claims(true), signInAnonymously: vi.fn(async () => ok) }
    await ensureGuestSession(auth)
    expect(auth.signInAnonymously).not.toHaveBeenCalled()
  })

  it('creates a guest only when signed out, passing the CAPTCHA token', async () => {
    const auth = { getClaims: claims(null), signInAnonymously: vi.fn(async () => ok) }
    await ensureGuestSession(auth, 'turnstile-token')
    expect(auth.signInAnonymously).toHaveBeenCalledExactlyOnceWith({
      options: { captchaToken: 'turnstile-token' },
    })
  })

  it('sends no token when the CAPTCHA is off', async () => {
    const auth = { getClaims: claims(null), signInAnonymously: vi.fn(async () => ok) }
    await ensureGuestSession(auth, null)
    expect(auth.signInAnonymously).toHaveBeenCalledWith({ options: { captchaToken: undefined } })
  })
})

describe('endSession', () => {
  it('signs out everywhere when the auth server answers', async () => {
    const signOut = vi.fn(async () => ok)
    expect(await endSession({ signOut })).toBe('global')
    expect(signOut).toHaveBeenCalledTimes(1)
  })

  it('falls back to a local sign-out on an error response', async () => {
    const signOut = vi.fn(async ({ scope }: { scope: string }) => ({
      error: scope === 'global' ? { message: 'Service Unavailable' } : null,
    }))
    expect(await endSession({ signOut })).toBe('local')
    expect(signOut).toHaveBeenLastCalledWith({ scope: 'local' })
  })

  it('falls back to a local sign-out when the request throws', async () => {
    const signOut = vi.fn(async ({ scope }: { scope: string }) => {
      if (scope === 'global') throw new TypeError('fetch failed')
      return ok
    })
    expect(await endSession({ signOut })).toBe('local')
  })
})

describe('authCookieNames', () => {
  it('picks session and verifier cookies only', () => {
    expect(
      authCookieNames([
        'sb-abc-auth-token',
        'sb-abc-auth-token.0',
        'sb-abc-auth-token.1',
        'sb-abc-auth-token-code-verifier',
        'sidebar_collapsed',
        'theme',
      ]),
    ).toEqual([
      'sb-abc-auth-token',
      'sb-abc-auth-token.0',
      'sb-abc-auth-token.1',
      'sb-abc-auth-token-code-verifier',
    ])
  })
})
