import { createHash } from 'node:crypto'
import {
  callStageLabels,
  callStages,
  difficultyLabels,
  productAreaLabels,
  type CallStage,
  type ProductArea,
} from './scenarios'

// The same ranking as public.pick_round_scenarios (supabase/migrations/20261219150300_practice_rounds.sql),
// which picks random rounds in the database; change both together. recommend.parity.test.ts
// runs both on the same data.

/** An active scenario that could be recommended. */
export type Candidate = {
  id: string
  slug: string
  title: string
  skill: string
  difficulty: number
  call_stage: string | null
  product_area: string | null
}

/** One of the user's past attempts, any status; score is null unless it was graded. */
export type PastAttempt = {
  id: string
  scenario_id: string
  skill: string
  difficulty: number
  score: number | null
  created_at: string
  /** On a retired scenario: counts toward the level, not toward the weakest skill. */
  retired: boolean
}

export type RoleKind = 'sdr' | 'ae' | 'se' | 'founder'

/** The call stages each role meets most; a founder (or any other title) weighs every stage the same. */
export const roleStages: Record<RoleKind, readonly CallStage[]> = {
  sdr: ['opener', 'gatekeeper', 'discovery', 'objection'],
  ae: ['discovery', 'objection', 'pricing', 'closing'],
  se: ['technical', 'procurement', 'discovery', 'objection'],
  founder: [],
}

const roleTitles: Record<string, RoleKind> = {
  'sdr/bdr': 'sdr',
  'account executive': 'ae',
  'sales engineer': 'se',
}

/** The role behind a title: one of the onboarding chips, in any case; anything else is a founder. */
export const roleKind = (role: string): RoleKind =>
  roleTitles[role.trim().toLowerCase()] ?? 'founder'

/** A stage the role meets most weighs three times as much as any other. */
export const stageWeight = (role: RoleKind, stage: string | null): number =>
  roleStages[role].some((s) => s === stage) ? 3 : 1

export const HIGH_SCORE = 70
export const LOW_SCORE = 40

export type Level = { level: 1 | 2 | 3; moved: 'up' | 'down' | null }

const byTimeThenId = (a: PastAttempt, b: PastAttempt) =>
  a.created_at.localeCompare(b.created_at) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

/**
 * The level to practise at. Start at 1; walking graded attempts oldest first, a score at the
 * current level counts up (70 or more) or down (under 40). The second up moves one level up (at
 * most 3) and the second down one level down (at least 1); either resets both counts.
 */
export function targetLevel(attempts: PastAttempt[]): Level {
  let level = 1
  let moved: Level['moved'] = null
  let up = 0
  let down = 0
  for (const { difficulty, score } of [...attempts].sort(byTimeThenId)) {
    if (score === null || difficulty !== level) continue
    if (score >= HIGH_SCORE) up++
    else if (score < LOW_SCORE) down++
    if (up === 2) {
      if (level < 3) moved = 'up'
      level = Math.min(level + 1, 3)
      up = down = 0
    } else if (down === 2) {
      if (level > 1) moved = 'down'
      level = Math.max(level - 1, 1)
      up = down = 0
    }
  }
  return { level: level as Level['level'], moved }
}

/** The skill with the lowest average score on active scenarios; ties go by name. */
export function weakestSkill(attempts: PastAttempt[]): string | null {
  const bySkill = new Map<string, number[]>()
  for (const { skill, score, retired } of attempts) {
    if (score !== null && !retired) bySkill.set(skill, [...(bySkill.get(skill) ?? []), score])
  }
  const ranked = [...bySkill].map(([skill, scores]) => ({
    skill,
    average: scores.reduce((sum, score) => sum + score, 0) / scores.length,
  }))
  ranked.sort((a, b) => a.average - b.average || (a.skill < b.skill ? -1 : 1))
  return ranked[0]?.skill ?? null
}

/** The first 8 hex digits of md5('<seed>:<scenario id>') as an integer: the seeded random draw. */
export const seededHash = (seed: number, id: string): number =>
  parseInt(createHash('md5').update(`${seed}:${id}`).digest('hex').slice(0, 8), 16)

export const RECENT_DAYS = 7

export type Recommendation<T extends Candidate> = { scenario: T; reason: string }

export type RecommendInput<T extends Candidate> = {
  scenarios: T[]
  area: ProductArea
  role: string
  attempts: PastAttempt[]
  now: Date
  seed: number
}

/**
 * Ranks the active scenarios for this user, each with the reason it ranks there. The pool is the
 * user's product area, or every area when it holds fewer than `count` (the note says so). Rank:
 * not attempted in the last seven days first, then closest to the target level, then a seeded
 * random draw divided by the weight (3 for a stage the role meets most, times 2 for the weakest
 * skill), then id: the same seed and history always give the same order.
 */
export function rankScenarios<T extends Candidate>(
  { scenarios, area, role, attempts, now, seed }: RecommendInput<T>,
  count: number,
): { ranked: Recommendation<T>[]; note: string | null } {
  const inArea = scenarios.filter((s) => s.product_area === area)
  const allAreas = inArea.length < count
  const pool = allAreas ? scenarios : inArea
  const note =
    allAreas && scenarios.length > inArea.length
      ? inArea.length === 0
        ? `No ${productAreaLabels[area]} scenarios yet, so this comes from other product areas.`
        : `Only ${inArea.length} ${productAreaLabels[area]} ${inArea.length === 1 ? 'scenario' : 'scenarios'} so far, so this includes other product areas.`
      : null

  const kind = roleKind(role)
  const { level, moved } = targetLevel(attempts)
  const weakest = weakestSkill(attempts)
  const since = now.getTime() - RECENT_DAYS * 24 * 60 * 60 * 1000
  const recent = new Set(
    attempts.filter((a) => Date.parse(a.created_at) > since).map((a) => a.scenario_id),
  )

  const ranked = pool
    .map((scenario) => {
      const isWeakest = weakest !== null && scenario.skill === weakest
      const weight = stageWeight(kind, scenario.call_stage) * (isWeakest ? 2 : 1)
      return {
        scenario,
        isWeakest,
        recent: recent.has(scenario.id) ? 1 : 0,
        distance: Math.abs(scenario.difficulty - level),
        draw: Math.floor(seededHash(seed, scenario.id) / weight),
      }
    })
    .sort(
      (a, b) =>
        a.recent - b.recent ||
        a.distance - b.distance ||
        a.draw - b.draw ||
        (a.scenario.id < b.scenario.id ? -1 : 1),
    )
    .map(({ scenario, isWeakest, recent: seen, distance }) => {
      const stage = scenario.call_stage as CallStage | null
      const parts = [
        scenario.product_area === area
          ? `Matches ${productAreaLabels[area]}`
          : `From ${productAreaLabels[scenario.product_area as ProductArea] ?? 'another area'}`,
        stage && stage in callStageLabels ? callStageLabels[stage] : null,
        isWeakest ? `Weakest skill: ${scenario.skill}` : null,
        distance === 0 && moved
          ? `${difficultyLabels[level]}, after two scores ${moved === 'up' ? `of ${HIGH_SCORE} or more` : `under ${LOW_SCORE}`}`
          : null,
        seen ? 'Seen this week, nothing newer fits' : null,
      ]
      return { scenario, reason: parts.filter(Boolean).join(' · ') }
    })
  return { ranked, note }
}

/** The next scenario to practise, with its reason, and the note when it falls back to other areas. */
export function recommend<T extends Candidate>(input: RecommendInput<T>) {
  const { ranked, note } = rankScenarios(input, 1)
  return ranked[0] ? { ...ranked[0], note } : null
}

const stageOrder = (stage: string | null) => callStages.findIndex((s) => s === stage)

/** A round as start_round picks it: the first `size` by rank, then in call order. */
export function pickRound<T extends Candidate>(input: RecommendInput<T>, size: number) {
  const { ranked, note } = rankScenarios(input, size)
  const picks = ranked
    .slice(0, size)
    .map((pick, rank) => ({ pick, rank }))
    .sort(
      (a, b) =>
        stageOrder(a.pick.scenario.call_stage) - stageOrder(b.pick.scenario.call_stage) ||
        a.rank - b.rank,
    )
    .map(({ pick }) => pick)
  return { picks, note }
}
