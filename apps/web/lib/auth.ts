import 'server-only'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'

/** Verifies the session JWT (getClaims checks the signature) and returns who is calling, or null. */
export const getAuth = cache(async () => {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getClaims()
  if (error || !data) return null
  const { claims } = data
  return {
    supabase,
    userId: claims.sub,
    email: typeof claims.email === 'string' && claims.email ? claims.email : null,
    isAnonymous: claims.is_anonymous === true,
  }
})

export type Auth = NonNullable<Awaited<ReturnType<typeof getAuth>>>

/** Call at the top of every page, server action and data function: never rely on proxy.ts alone. */
export async function requireUser(): Promise<Auth> {
  const auth = await getAuth()
  if (!auth) redirect('/login')
  return auth
}

/** The user's access token, forwarded to the coach service, which verifies it itself. */
export async function getAccessToken(auth: Auth): Promise<string | null> {
  const { data } = await auth.supabase.auth.getSession()
  return data.session?.access_token ?? null
}
