import 'server-only'
import { z } from 'zod'
import { requireUser } from '@/lib/auth'
import { attemptColumns, attemptListColumns } from '@/lib/data/columns'
import { criterionSchema, evaluationSchema, type EvaluationView } from '@/lib/feedback/events'
import { pageOf, type HistoryCursor } from '@/lib/history'
import { speechMetricsSchema, type SpeechMetrics } from '@/lib/speech'

const levelsSchema = z.array(criterionSchema.shape.level).catch([])

export const HISTORY_PAGE_SIZE = 50

/** One page of attempts, newest first, and a cursor for the next (older) page. */
export async function listAttempts({
  limit = HISTORY_PAGE_SIZE,
  before,
}: { limit?: number; before?: HistoryCursor } = {}) {
  const { supabase, userId } = await requireUser()
  let query = supabase
    .from('attempt_history')
    .select(attemptListColumns)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit + 1)
  if (before) {
    // Keyset on (created_at, id): stable while new attempts arrive at the top.
    const at = `"${before.createdAt}"`
    query = query.or(`created_at.lt.${at},and(created_at.eq.${at},id.lt.${before.id})`)
  }
  const { data, error } = await query
  if (error) throw new Error(`Could not load attempts: ${error.message}`)
  const { items, next } = pageOf(data, limit)
  return {
    attempts: items.map(({ levels, is_first, ...attempt }) => ({
      ...attempt,
      isFirst: is_first ?? false,
      levels: levelsSchema.parse(levels),
    })),
    next,
  }
}

export type AttemptSummary = Awaited<ReturnType<typeof listAttempts>>['attempts'][number]

export type AttemptDetail = {
  id: string
  createdAt: string
  mode: 'text' | 'voice'
  status: 'pending' | 'evaluated' | 'failed'
  prompt: string
  answer: string
  speech: SpeechMetrics | null
  scenario: {
    id: string
    slug: string
    title: string
    topic: string
    skill: string
    difficulty: number
    call_stage: string | null
    product_area: string | null
    buyer_persona: string | null
    archived_at: string | null
  }
  evaluation: EvaluationView | null
  parent: { id: string; answer: string; evaluation: EvaluationView | null } | null
}

async function fetchAttempt(id: string) {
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

const parseEvaluation = (value: unknown) => {
  const parsed = evaluationSchema.safeParse(value)
  return parsed.success ? parsed.data : null
}

/** One attempt with its evaluation and, for a retry, the attempt it retried. */
export async function getAttempt(id: string): Promise<AttemptDetail | null> {
  if (!z.uuid().safeParse(id).success) return null
  const row = await fetchAttempt(id)
  if (!row) return null
  const parentRow = row.parent_attempt_id ? await fetchAttempt(row.parent_attempt_id) : null
  const speech = speechMetricsSchema.safeParse(row.speech)
  return {
    id: row.id,
    createdAt: row.created_at,
    mode: row.mode,
    status: row.status,
    prompt: row.prompt,
    answer: row.answer,
    speech: speech.success ? speech.data : null,
    scenario: row.scenario,
    evaluation: parseEvaluation(row.evaluation),
    parent: parentRow
      ? {
          id: parentRow.id,
          answer: parentRow.answer,
          evaluation: parseEvaluation(parentRow.evaluation),
        }
      : null,
  }
}

/** Evaluated attempts since a moment, for the weekly goal. */
export async function countEvaluatedSince(since: Date): Promise<number> {
  const { supabase, userId } = await requireUser()
  const { count, error } = await supabase
    .from('attempts')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('status', 'evaluated')
    .gte('created_at', since.toISOString())
  if (error) throw new Error(`Could not count attempts: ${error.message}`)
  return count ?? 0
}

/** The model answer, which the database releases only after an evaluated attempt on the scenario. */
export async function getReferenceAnswer(scenarioId: string): Promise<string | null> {
  if (!z.uuid().safeParse(scenarioId).success) return null
  const { supabase } = await requireUser()
  const { data, error } = await supabase.rpc('get_reference_answer', { p_scenario_id: scenarioId })
  if (error) throw new Error(`Could not load the reference answer: ${error.message}`)
  return data
}
