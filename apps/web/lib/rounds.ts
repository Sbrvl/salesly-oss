import { localTime } from './feedback/errors'
import type { Level } from './levels'
import { callStages } from './scenarios'

export const ROUND_SIZES = [3, 5, 8] as const
export type RoundSize = (typeof ROUND_SIZES)[number]

/** What a refused round start says, with the local time the daily limit frees a slot. */
export function roundStartError(
  state: { error: string | null; resetsAt?: string },
  now = new Date(),
): string | null {
  if (!state.error) return null
  return state.resetsAt
    ? `${state.error} You can start another at ${localTime(state.resetsAt, now)}.`
    : state.error
}

type MomentScenario = {
  id: string
  skill: string
  call_stage: string | null
  archived_at: string | null
}

/** A moment's graded attempt, as stored: its score and each criterion's level. */
export type GradedAttempt = { id: string; scenario_id: string; score: number; levels: Level[] }

/** An attempt that holds or held the moment without a score: still grading, or failed. */
export type LiveAttempt = { id: string; scenario_id: string; status: 'pending' | 'failed' }

export type Moment<S extends MomentScenario> = {
  scenario: S
  attempt: GradedAttempt | null
  /** The newest ungraded attempt: a pending one holds the moment, a failed one frees it. */
  live: LiveAttempt | null
  /**
   * Retired after the round was drawn and never graded: the moment is skipped. It counts as done
   * and stays out of every average.
   */
  retired: boolean
}

const stageIndex = (stage: string | null) => {
  const index = callStages.findIndex((s) => s === stage)
  return index === -1 ? callStages.length : index
}

/**
 * A round's moments in call order (opener to closing; the round's own order breaks ties), each
 * with its graded attempt if there is one. A scenario the round does not hold is dropped.
 */
export function roundMoments<S extends MomentScenario>(
  scenarioIds: string[],
  scenarios: S[],
  graded: GradedAttempt[],
  live: LiveAttempt[] = [],
): Moment<S>[] {
  const byId = new Map(scenarios.map((s) => [s.id, s]))
  return scenarioIds
    .map((id, order) => ({ scenario: byId.get(id), order }))
    .filter((m): m is { scenario: S; order: number } => m.scenario !== undefined)
    .sort(
      (a, b) =>
        stageIndex(a.scenario.call_stage) - stageIndex(b.scenario.call_stage) || a.order - b.order,
    )
    .map(({ scenario }) => {
      // The database allows one live (pending or evaluated) attempt per scenario per round.
      const attempt = graded.find((a) => a.scenario_id === scenario.id) ?? null
      const ungraded = attempt ? null : (live.find((a) => a.scenario_id === scenario.id) ?? null)
      const pending = ungraded?.status === 'pending'
      return {
        scenario,
        attempt,
        live: ungraded,
        retired: scenario.archived_at !== null && attempt === null && !pending,
      }
    })
}

/** Whether a moment needs nothing more: graded, or skipped because its scenario was retired. */
export const momentDone = (moment: Moment<MomentScenario>) =>
  moment.attempt !== null || moment.retired

/** The index of the first moment still open (to answer or still grading), or null once all are done. */
export function currentMoment(moments: Moment<MomentScenario>[]): number | null {
  const index = moments.findIndex((m) => !momentDone(m))
  return index === -1 ? null : index
}

export type SkillScore = { skill: string; score: number }

export type RoundSummary = {
  graded: number
  /** Moments skipped because their scenario was retired; never part of an average. */
  retired: number
  total: number
  /** Mean of the stored scores, rounded; null before the first graded moment. */
  average: number | null
  strongest: SkillScore | null
  /** Null when only one skill was graded, since it is also the strongest. */
  weakest: SkillScore | null
}

/** The end-of-round numbers, computed from stored evaluations only. */
export function summarizeRound(moments: Moment<MomentScenario>[]): RoundSummary {
  const graded = moments.filter(
    (m): m is Moment<MomentScenario> & { attempt: GradedAttempt } => m.attempt !== null,
  )
  const mean = (scores: number[]) =>
    Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)
  const bySkill = new Map<string, number[]>()
  for (const { scenario, attempt } of graded) {
    bySkill.set(scenario.skill, [...(bySkill.get(scenario.skill) ?? []), attempt.score])
  }
  const skills = [...bySkill]
    .map(([skill, scores]) => ({ skill, score: mean(scores) }))
    .sort((a, b) => b.score - a.score || a.skill.localeCompare(b.skill))
  return {
    graded: graded.length,
    retired: moments.filter((m) => m.retired).length,
    total: moments.length,
    average: graded.length > 0 ? mean(graded.map(({ attempt }) => attempt.score)) : null,
    strongest: skills[0] ?? null,
    weakest: skills.length > 1 ? skills.at(-1)! : null,
  }
}
