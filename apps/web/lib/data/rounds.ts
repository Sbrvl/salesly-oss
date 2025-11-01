import 'server-only'
import { z } from 'zod'
import { requireUser } from '@/lib/auth'
import { criterionSchema } from '@/lib/feedback/events'
import { roundMoments, type GradedAttempt } from '@/lib/rounds'

const roundColumns = 'id, size, scenario_ids, created_at, completed_at'
const gradedSchema = z.object({
  score: z.number(),
  criteria: z.array(criterionSchema.pick({ level: true })),
})

/** A round with its moments in call order and each moment's stored, graded attempt. */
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

  const [scenarios, attempts] = await Promise.all([
    supabase
      .from('scenarios')
      .select(
        'id, slug, title, topic, skill, difficulty, call_stage, product_area, buyer_persona, situation, prompt, rubric',
      )
      .in('id', round.scenario_ids),
    supabase
      .from('attempts')
      .select('id, scenario_id, evaluation:evaluations(score, criteria)')
      .eq('user_id', userId)
      .eq('round_id', id)
      .eq('status', 'evaluated'),
  ])
  if (scenarios.error) throw new Error(`Could not load scenarios: ${scenarios.error.message}`)
  if (attempts.error) throw new Error(`Could not load attempts: ${attempts.error.message}`)

  const graded: GradedAttempt[] = attempts.data.flatMap(
    ({ id: attemptId, scenario_id, evaluation }) => {
      const parsed = gradedSchema.safeParse(evaluation)
      if (!parsed.success) return []
      const levels = parsed.data.criteria.map(({ level }) => level)
      return [{ id: attemptId, scenario_id, score: parsed.data.score, levels }]
    },
  )
  return { round, moments: roundMoments(round.scenario_ids, scenarios.data, graded) }
}

export type Round = NonNullable<Awaited<ReturnType<typeof getRound>>>

/** Rounds not finished yet, newest first, with how many moments are graded. */
export async function listOpenRounds() {
  const { supabase, userId } = await requireUser()
  const { data, error } = await supabase
    .from('practice_rounds')
    .select(`${roundColumns}, attempts(scenario_id, status)`)
    .eq('user_id', userId)
    .is('completed_at', null)
    .order('created_at', { ascending: false })
    .limit(10)
  if (error) throw new Error(`Could not load rounds: ${error.message}`)
  return data.map(({ attempts, ...round }) => ({
    ...round,
    graded: new Set(attempts.filter((a) => a.status === 'evaluated').map((a) => a.scenario_id))
      .size,
  }))
}

export type OpenRound = Awaited<ReturnType<typeof listOpenRounds>>[number]
