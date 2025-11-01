import 'server-only'
import { z } from 'zod'
import { requireUser } from '@/lib/auth'
import { getPendingTimeoutMs } from '@/lib/coach'
import { isStalePending } from '@/lib/pending'
import { criterionSchema } from '@/lib/feedback/events'
import { momentDone, roundMoments, type GradedAttempt, type LiveAttempt } from '@/lib/rounds'

const roundColumns = 'id, size, scenario_ids, created_at, completed_at, abandoned_at'
const gradedSchema = z.object({
  score: z.number(),
  criteria: z.array(criterionSchema.pick({ level: true })),
})

/** A round with its moments in call order, each with its graded or still-live attempt. */
export async function getRound(id: string) {
  if (!z.uuid().safeParse(id).success) return null
  const { supabase, userId } = await requireUser()
  const { data: round, error } = await supabase
    .from('practice_rounds')
    .select(roundColumns)
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw new Error(`Could not load the round: ${error.message}`)
  if (!round) return null

  const [scenarios, attempts, timeoutMs] = await Promise.all([
    supabase
      .from('scenarios')
      .select(
        'id, slug, title, topic, skill, difficulty, call_stage, product_area, buyer_persona, situation, prompt, rubric, archived_at',
      )
      .in('id', round.scenario_ids),
    supabase
      .from('attempts')
      .select('id, scenario_id, status, created_at, evaluation:evaluations(score, criteria)')
      .eq('user_id', userId)
      .eq('round_id', id)
      .order('created_at', { ascending: false }),
    getPendingTimeoutMs(),
  ])
  if (scenarios.error) throw new Error(`Could not load scenarios: ${scenarios.error.message}`)
  if (attempts.error) throw new Error(`Could not load attempts: ${attempts.error.message}`)

  // Newest first, so a moment's live attempt is its latest pending or failed one.
  // A pending attempt past the coach's timeout died while grading: it frees its moment.
  const live: LiveAttempt[] = attempts.data.flatMap((attempt) =>
    attempt.status === 'evaluated'
      ? []
      : [
          {
            id: attempt.id,
            scenario_id: attempt.scenario_id,
            status: isStalePending(attempt, timeoutMs) ? 'failed' : attempt.status,
          },
        ],
  )
  const graded: GradedAttempt[] = attempts.data.flatMap(
    ({ id: attemptId, scenario_id, status, evaluation }) => {
      if (status !== 'evaluated') return []
      const parsed = gradedSchema.safeParse(evaluation)
      if (!parsed.success) return []
      const levels = parsed.data.criteria.map(({ level }) => level)
      return [{ id: attemptId, scenario_id, score: parsed.data.score, levels }]
    },
  )
  return { round, moments: roundMoments(round.scenario_ids, scenarios.data, graded, live) }
}

export type Round = NonNullable<Awaited<ReturnType<typeof getRound>>>

/**
 * The latest rounds, newest first, with how many moments are done: graded, or skipped because
 * their scenario was retired (the same rule as the round page).
 */
export async function listRounds() {
  const { supabase, userId } = await requireUser()
  const { data, error } = await supabase
    .from('practice_rounds')
    .select(`${roundColumns}, attempts(id, scenario_id, status, created_at)`)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(10)
  if (error) throw new Error(`Could not load rounds: ${error.message}`)
  const timeoutMs = await getPendingTimeoutMs()
  const ids = [...new Set(data.flatMap((round) => round.scenario_ids))]
  const { data: scenarios, error: scenariosError } = await supabase
    .from('scenarios')
    .select('id, skill, call_stage, archived_at')
    .in('id', ids)
  if (scenariosError) throw new Error(`Could not load scenarios: ${scenariosError.message}`)
  return data.map(({ attempts, ...round }) => {
    const graded = attempts
      .filter((a) => a.status === 'evaluated')
      .map((a) => ({ id: a.id, scenario_id: a.scenario_id, score: 0, levels: [] }))
    const live = attempts.flatMap((a) =>
      a.status === 'evaluated'
        ? []
        : [
            {
              id: a.id,
              scenario_id: a.scenario_id,
              status: isStalePending(a, timeoutMs) ? ('failed' as const) : a.status,
            },
          ],
    )
    const moments = roundMoments(round.scenario_ids, scenarios, graded, live)
    return { ...round, done: moments.filter(momentDone).length, size: moments.length }
  })
}

export type RoundListItem = Awaited<ReturnType<typeof listRounds>>[number]

/** The user's one open round (neither complete nor abandoned), if any. */
export async function getOpenRoundId(): Promise<string | null> {
  const { supabase, userId } = await requireUser()
  const { data, error } = await supabase
    .from('practice_rounds')
    .select('id')
    .eq('user_id', userId)
    .is('completed_at', null)
    .is('abandoned_at', null)
    .maybeSingle()
  if (error) throw new Error(`Could not load the open round: ${error.message}`)
  return data?.id ?? null
}

/** Round starts allowed in any rolling 24 hours (practice_rounds_draw in the database). */
const ROUND_STARTS_PER_DAY = 20

/** When the oldest of the last day's round starts drops out of the 24-hour window. */
export async function roundStartsResetAt(): Promise<string | null> {
  const { supabase, userId } = await requireUser()
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
  const { data, error } = await supabase
    .from('practice_rounds')
    .select('created_at')
    .eq('user_id', userId)
    .gt('created_at', since)
    .order('created_at', { ascending: false })
    .range(ROUND_STARTS_PER_DAY - 1, ROUND_STARTS_PER_DAY - 1)
    .maybeSingle()
  if (error || !data) return null
  return new Date(Date.parse(data.created_at) + 24 * 60 * 60 * 1000).toISOString()
}
