// Auth decisions kept apart from Next.js so they can be tested against a fake Supabase client.

type AuthError = { message: string; code?: string }
type AuthResult = Promise<{ error: AuthError | null }>

export type SessionAuth = {
  getClaims(): Promise<{ data: { claims: { is_anonymous?: boolean } } | null }>
}

export type EmailAuth = SessionAuth & {
  updateUser(
    attributes: { email: string },
    options: { emailRedirectTo: string },
  ): Promise<{ data: { user: { email?: string } | null }; error: AuthError | null }>
  signInWithOtp(credentials: { email: string; options: { emailRedirectTo: string } }): AuthResult
  refreshSession(): AuthResult
}

export type GuestAuth = SessionAuth & {
  signInAnonymously(credentials: { options: { captchaToken?: string } }): AuthResult
}

export type SignOutAuth = { signOut(options: { scope: 'global' | 'local' }): AuthResult }

/**
 * A guest adding an email keeps the same user id (and history) through updateUser; only a
 * signed-out visitor gets a sign-in link, which may create a new user. `saved` means the email is
 * already on the account (projects without email confirmation), so there is no link to wait for.
 */
export async function requestEmailLink(
  auth: EmailAuth,
  email: string,
  emailRedirectTo: string,
): Promise<{ error: AuthError | null; linkedGuest: boolean; saved: boolean }> {
  const { data } = await auth.getClaims()
  if (data?.claims.is_anonymous === true) {
    const { data: updated, error } = await auth.updateUser({ email }, { emailRedirectTo })
    const saved = !error && updated.user?.email === email
    // The JWT still says is_anonymous until it is refreshed.
    if (saved) await auth.refreshSession()
    return { error, linkedGuest: true, saved }
  }
  const { error } = await auth.signInWithOtp({ email, options: { emailRedirectTo } })
  return { error, linkedGuest: false, saved: false }
}

/**
 * Reuses any current session, so a returning guest keeps their history. Runs in the browser, so
 * Supabase's per-IP limit and CAPTCHA (an optional Turnstile token) see the visitor.
 */
export async function ensureGuestSession(
  auth: GuestAuth,
  captchaToken?: string | null,
): Promise<{ error: AuthError | null }> {
  const { data } = await auth.getClaims()
  if (data) return { error: null }
  return auth.signInAnonymously({ options: { captchaToken: captchaToken ?? undefined } })
}

/** Revokes every session when the auth server answers, and at least this one when it does not. */
export async function endSession(auth: SignOutAuth): Promise<'global' | 'local'> {
  try {
    const { error } = await auth.signOut({ scope: 'global' })
    if (!error) return 'global'
  } catch {
    // Network failure: fall through to the local sign-out below.
  }
  await auth.signOut({ scope: 'local' }).catch(() => undefined)
  return 'local'
}

/** Supabase session cookies, including chunked (`.0`, `.1`) and PKCE verifier cookies. */
export function authCookieNames(names: string[]): string[] {
  return names.filter((name) => /^sb-.+-auth-token/.test(name))
}
