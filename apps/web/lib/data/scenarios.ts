import 'server-only'
import { requireUser } from '@/lib/auth'
import { scenarioColumns } from '@/lib/data/columns'
import type { PracticeKind } from '@/lib/scenarios'
import { escapeLike, type ScenarioFilters } from '@/lib/schemas'

export async function listScenarios(filters: ScenarioFilters = {}) {
  const { supabase } = await requireUser()
  // shortcut: one page of up to 500 rows and a title-only search; add keyset pagination and
  // full-text search once the library outgrows the seeded set.
  let query = supabase
    .from('scenarios')
    .select('id, slug, kind, title, topic, skill, difficulty')
    .order('difficulty')
    .order('title')
    .limit(500)
  if (filters.kind) query = query.eq('kind', filters.kind)
  if (filters.topic) query = query.eq('topic', filters.topic)
  if (filters.difficulty) query = query.eq('difficulty', filters.difficulty)
  if (filters.q) query = query.ilike('title', `%${escapeLike(filters.q)}%`)
  const { data, error } = await query
  if (error) throw new Error(`Could not load scenarios: ${error.message}`)
  return data
}

export type ScenarioSummary = Awaited<ReturnType<typeof listScenarios>>[number]

export async function listTopics(kind?: PracticeKind): Promise<string[]> {
  const { supabase } = await requireUser()
  let query = supabase.from('scenarios').select('topic')
  if (kind) query = query.eq('kind', kind)
  const { data, error } = await query
  if (error) throw new Error(`Could not load topics: ${error.message}`)
  return [...new Set(data.map(({ topic }) => topic))].sort((a, b) => a.localeCompare(b))
}

export async function getScenario(slug: string) {
  const { supabase } = await requireUser()
  const { data, error } = await supabase
    .from('scenarios')
    .select(scenarioColumns)
    .eq('slug', slug)
    .maybeSingle()
  if (error) throw new Error(`Could not load scenario: ${error.message}`)
  return data
}

/** A scenario for a skill, preferring one the user has not tried yet. */
export async function pickScenarioForSkill(
  kind: PracticeKind,
  skill: string,
): Promise<string | null> {
  const { supabase, userId } = await requireUser()
  const [scenarios, attempted] = await Promise.all([
    supabase
      .from('scenarios')
      .select('id, slug')
      .eq('kind', kind)
      .eq('skill', skill)
      .order('difficulty')
      .limit(50),
    supabase.from('attempts').select('scenario_id').eq('user_id', userId).limit(500),
  ])
  if (scenarios.error) throw new Error(`Could not load scenarios: ${scenarios.error.message}`)
  if (attempted.error) throw new Error(`Could not load attempts: ${attempted.error.message}`)
  const tried = new Set(attempted.data?.map(({ scenario_id }) => scenario_id))
  const fresh = scenarios.data.find(({ id }) => !tried.has(id))
  return (fresh ?? scenarios.data[0])?.slug ?? null
}
