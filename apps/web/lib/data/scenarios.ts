import 'server-only'
import { cache } from 'react'
import { requireUser } from '@/lib/auth'
import { scenarioColumns } from '@/lib/data/columns'
import { getProfile } from '@/lib/data/profile'
import { escapeLike, type ScenarioFilters } from '@/lib/schemas'
import type { WorkspaceScenario } from '@/components/practice/scenario-header'

/** Active scenarios only: retired ones stay readable through past attempts, never for new reps. */
export async function listScenarios(filters: ScenarioFilters = {}) {
  const { supabase } = await requireUser()
  // shortcut: one page of up to 500 rows and a title-only search; add keyset pagination and
  // full-text search once the library outgrows the seeded set.
  let query = supabase
    .from('scenarios')
    .select('id, slug, title, topic, skill, difficulty, call_stage, product_area, buyer_persona')
    .is('archived_at', null)
    .order('difficulty')
    .order('title')
    .limit(500)
  if (filters.stage) query = query.eq('call_stage', filters.stage)
  if (filters.area) query = query.eq('product_area', filters.area)
  if (filters.difficulty) query = query.eq('difficulty', filters.difficulty)
  if (filters.q) query = query.ilike('title', `%${escapeLike(filters.q)}%`)
  const { data, error } = await query
  if (error) throw new Error(`Could not load scenarios: ${error.message}`)
  return data
}

/** Every active scenario, read once per request and shared by the layout, Practice and Up next. */
export const listActiveScenarios = cache(() => listScenarios())

export type ScenarioSummary = Awaited<ReturnType<typeof listScenarios>>[number]

/**
 * Scenario text with {product} and {product_summary} filled in from the user's profile by the
 * database's render_scenario_text, the one implementation the coach also uses.
 */
async function renderText(template: string): Promise<string> {
  const [{ supabase }, profile] = await Promise.all([requireUser(), getProfile()])
  const { data, error } = await supabase.rpc('render_scenario_text', {
    template,
    product_name: profile?.product_name ?? '',
    product_summary: profile?.product_summary ?? '',
  })
  if (error) throw new Error(`Could not render the scenario: ${error.message}`)
  return data
}

/** Any scenario, retired ones included, so an old link explains itself instead of a 404. */
export const getScenario = cache(async (slug: string) => {
  const { supabase } = await requireUser()
  const { data, error } = await supabase
    .from('scenarios')
    .select(scenarioColumns)
    .eq('slug', slug)
    .maybeSingle()
  if (error) throw new Error(`Could not load scenario: ${error.message}`)
  return data && renderScenario(data)
})

/** The scenario with its situation and prompt rendered for this user. */
export async function renderScenario<T extends { situation: string; prompt: string }>(
  scenario: T,
): Promise<T> {
  const [situation, prompt] = await Promise.all([
    renderText(scenario.situation),
    renderText(scenario.prompt),
  ])
  return { ...scenario, situation, prompt }
}

/** The fields the workspace shows, picked from a loaded scenario. */
export function toWorkspaceScenario(scenario: WorkspaceScenario): WorkspaceScenario {
  const { id, slug, title, topic, skill, difficulty, call_stage, product_area } = scenario
  const { buyer_persona, situation, prompt } = scenario
  return {
    id,
    slug,
    title,
    topic,
    skill,
    difficulty,
    call_stage,
    product_area,
    buyer_persona,
    situation,
    prompt,
  }
}
