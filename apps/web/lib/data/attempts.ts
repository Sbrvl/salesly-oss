import 'server-only'
import { z } from 'zod'
import { requireUser } from '@/lib/auth'
import { attemptColumns } from '@/lib/data/columns'

export async function listAttempts(limit = 50) {
  const { supabase, userId } = await requireUser()
  const { data, error } = await supabase
    .from('attempts')
    .select(
      'id, created_at, mode, status, scenario:scenarios(slug, title, kind), evaluation:evaluations(score, summary)',
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw new Error(`Could not load attempts: ${error.message}`)
  return data
}

export type AttemptSummary = Awaited<ReturnType<typeof listAttempts>>[number]

export async function getAttempt(id: string) {
  if (!z.uuid().safeParse(id).success) return null
  const { supabase, userId } = await requireUser()
  const { data, error } = await supabase
    .from('attempts')
    .select(attemptColumns)
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw new Error(`Could not load attempt: ${error.message}`)
  return data
}
