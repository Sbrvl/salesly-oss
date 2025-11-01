import 'server-only'
import { requireUser } from '@/lib/auth'

export async function getSkillProgress() {
  const { supabase, userId } = await requireUser()
  const { data, error } = await supabase
    .from('skill_progress')
    .select('call_stage, skill, attempts, average_score, last_score, last_attempted_at')
    .eq('user_id', userId)
    .order('last_attempted_at', { ascending: false })
  if (error) throw new Error(`Could not load progress: ${error.message}`)
  return data
}

export type SkillProgress = Awaited<ReturnType<typeof getSkillProgress>>[number]
