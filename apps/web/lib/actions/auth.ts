'use server'

import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { authCookieNames, endSession, ensureGuestSession, requestEmailLink } from '@/lib/auth-flows'
import { safeNextPath } from '@/lib/navigation'
import { createClient } from '@/lib/supabase/server'

export type MagicLinkState = {
  status: 'idle' | 'sent' | 'error'
  message?: string
  linkedGuest?: boolean
}

export async function sendMagicLink(
  _previous: MagicLinkState,
  formData: FormData,
): Promise<MagicLinkState> {
  const email = z.email().safeParse(formData.get('email'))
  if (!email.success) return { status: 'error', message: 'Enter a valid email address.' }
  const next = safeNextPath(formData.get('next'))
  const origin = (await headers()).get('origin')
  const supabase = await createClient()
  const { error, linkedGuest, saved } = await requestEmailLink(
    supabase.auth,
    email.data,
    `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
  )
  if (error?.code === 'email_exists') {
    return {
      status: 'error',
      message: 'That email already has an account. Sign out of the guest session to use it.',
    }
  }
  if (error)
    return { status: 'error', message: 'We could not send the link. Try again in a minute.' }
  if (saved) redirect(next)
  return { status: 'sent', message: email.data, linkedGuest }
}

export async function continueAsGuest(formData: FormData): Promise<void> {
  const supabase = await createClient()
  const { error } = await ensureGuestSession(supabase.auth)
  if (error) redirect('/login?error=guest')
  redirect(safeNextPath(formData.get('next')))
}

export async function signOut(): Promise<void> {
  const supabase = await createClient()
  await endSession(supabase.auth)
  // Whatever the auth server said, this browser must not keep a session it could resume.
  const cookieStore = await cookies()
  for (const name of authCookieNames(cookieStore.getAll().map(({ name }) => name))) {
    cookieStore.delete(name)
  }
  redirect('/login')
}
