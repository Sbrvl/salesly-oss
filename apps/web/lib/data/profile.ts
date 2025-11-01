import 'server-only'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { requireUser } from '@/lib/auth'
import { profileColumns } from '@/lib/data/columns'
import { isPersonalised } from '@/lib/schemas'

/** Cached per request: the layout, pages and scenario rendering all read it. */
export const getProfile = cache(async () => {
  const { supabase, userId } = await requireUser()
  const { data, error } = await supabase
    .from('profiles')
    .select(profileColumns)
    .eq('id', userId)
    .maybeSingle()
  if (error) throw new Error(`Could not load profile: ${error.message}`)
  return data
})

export type Profile = NonNullable<Awaited<ReturnType<typeof getProfile>>>

/**
 * The signed-in user and their profile, or a redirect to onboarding until all four answers are
 * valid. Layouts are not re-rendered on soft navigation and pages render beside them, so every
 * page that spends anything calls this itself, not only the layout.
 */
export async function requirePersonalised() {
  const [auth, profile] = await Promise.all([requireUser(), getProfile()])
  if (!profile || !isPersonalised(profile)) redirect('/onboarding')
  return { auth, profile }
}
