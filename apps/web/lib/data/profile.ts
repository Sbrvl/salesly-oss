import 'server-only'
import { cache } from 'react'
import { requireUser } from '@/lib/auth'
import { profileColumns } from '@/lib/data/columns'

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
