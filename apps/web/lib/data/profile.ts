import 'server-only'
import { requireUser } from '@/lib/auth'
import { profileColumns } from '@/lib/data/columns'

export async function getProfile() {
  const { supabase, userId } = await requireUser()
  const { data, error } = await supabase
    .from('profiles')
    .select(profileColumns)
    .eq('id', userId)
    .maybeSingle()
  if (error) throw new Error(`Could not load profile: ${error.message}`)
  return data
}

export type Profile = NonNullable<Awaited<ReturnType<typeof getProfile>>>
