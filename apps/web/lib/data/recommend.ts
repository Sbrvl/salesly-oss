import 'server-only'
import { z } from 'zod'
import { requireUser } from '@/lib/auth'
import { getProfile } from '@/lib/data/profile'
import { listActiveScenarios } from '@/lib/data/scenarios'
import { recommend, RECENT_DAYS, type PastAttempt } from '@/lib/recommend'
import { productAreas } from '@/lib/scenarios'

/** PostgREST returns at most this many rows per request (the API's max_rows). */
const PAGE = 1000

const rowSchema = z.object({
  id: z.string(),
  scenario_id: z.string(),
  created_at: z.string(),
  status: z.string(),
  evaluation: z.object({ score: z.number() }).nullable(),
  scenario: z.object({
    skill: z.string(),
    difficulty: z.number(),
    archived_at: z.string().nullable(),
  }),
})

/**
 * The history pick_round_scenarios reads, in full: every evaluated attempt (for the level and the
 * weakest skill) and every attempt of the last week (to avoid repeats), paged past max_rows.
 */
async function pastAttempts(now: Date): Promise<PastAttempt[]> {
  const { supabase, userId } = await requireUser()
  const since = new Date(now.getTime() - RECENT_DAYS * 24 * 60 * 60 * 1000).toISOString()
  const rows: z.infer<typeof rowSchema>[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('attempts')
      .select(
        'id, scenario_id, created_at, status, evaluation:evaluations(score), scenario:scenarios(skill, difficulty, archived_at)',
      )
      .eq('user_id', userId)
      .or(`status.eq.evaluated,created_at.gt.${since}`)
      .order('created_at')
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) throw new Error(`Could not load attempts: ${error.message}`)
    rows.push(...z.array(rowSchema).parse(data))
    if (data.length < PAGE) break
  }
  return rows.map((row) => ({
    id: row.id,
    scenario_id: row.scenario_id,
    skill: row.scenario.skill,
    difficulty: row.scenario.difficulty,
    score: row.status === 'evaluated' ? (row.evaluation?.score ?? null) : null,
    created_at: row.created_at,
    retired: row.scenario.archived_at !== null,
  }))
}

/** How many attempts the user has made: the seed, so the pick moves on as they practise. */
async function attemptCount(): Promise<number> {
  const { supabase, userId } = await requireUser()
  const { count, error } = await supabase
    .from('attempts')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
  if (error) throw new Error(`Could not count attempts: ${error.message}`)
  return count ?? 0
}

/** The next scenario for this user, with the reason and any note, from stored data only. */
export async function recommendNext() {
  const now = new Date()
  const [profile, scenarios, attempts, seed] = await Promise.all([
    getProfile(),
    listActiveScenarios(),
    pastAttempts(now),
    attemptCount(),
  ])
  const area = productAreas.find((a) => a === profile?.product_area)
  if (!profile || !area) return null
  return recommend({ scenarios, area, role: profile.role_title ?? '', attempts, now, seed })
}

export type NextPick = NonNullable<Awaited<ReturnType<typeof recommendNext>>>
