import { describe, expect, it } from 'vitest'
import type { Level } from './levels'
import {
  currentMoment,
  momentDone,
  roundMoments,
  summarizeRound,
  type GradedAttempt,
  type LiveAttempt,
  roundStartError,
} from './rounds'

const scenario = (
  id: string,
  call_stage: string | null,
  skill = `${id} skill`,
  archived_at: string | null = null,
) => ({ id, call_stage, skill, archived_at })
const live = (scenario_id: string, status: LiveAttempt['status']): LiveAttempt => ({
  id: `live-${scenario_id}`,
  scenario_id,
  status,
})
const graded = (scenario_id: string, score: number, levels: Level[] = [2, 3]): GradedAttempt => ({
  id: `attempt-${scenario_id}`,
  scenario_id,
  score,
  levels,
})

const scenarios = [
  scenario('close', 'closing', 'Next steps'),
  scenario('price', 'pricing', 'Pricing pushback'),
  scenario('open', 'opener', 'Earning 30 seconds'),
  scenario('price-2', 'pricing', 'Pricing pushback'),
]
const ids = ['close', 'price', 'open', 'price-2']

describe('roundMoments', () => {
  it('orders moments as a call runs, keeping the round order within a stage', () => {
    expect(roundMoments(ids, scenarios, []).map((m) => m.scenario.id)).toEqual([
      'open',
      'price',
      'price-2',
      'close',
    ])
  })

  it('attaches each graded attempt to its moment and drops unknown scenarios', () => {
    const moments = roundMoments([...ids, 'gone'], scenarios, [graded('price', 60)])
    expect(moments).toHaveLength(4)
    expect(moments[1]!.attempt).toEqual(graded('price', 60))
    expect(moments[0]!.attempt).toBeNull()
  })
})

describe('currentMoment', () => {
  it('is the first moment without a graded attempt, then null when the round is done', () => {
    expect(currentMoment(roundMoments(ids, scenarios, []))).toBe(0)
    expect(currentMoment(roundMoments(ids, scenarios, [graded('open', 50)]))).toBe(1)
    const all = ids.map((id) => graded(id, 50))
    expect(currentMoment(roundMoments(ids, scenarios, all))).toBeNull()
  })
})

describe('summarizeRound', () => {
  it('has no numbers before the first graded moment', () => {
    expect(summarizeRound(roundMoments(ids, scenarios, []))).toEqual({
      graded: 0,
      retired: 0,
      total: 4,
      average: null,
      strongest: null,
      weakest: null,
    })
  })

  it('averages the stored scores and ranks skills by their mean', () => {
    const attempts = [
      graded('open', 90),
      graded('price', 41),
      graded('price-2', 60),
      graded('close', 75),
    ]
    expect(summarizeRound(roundMoments(ids, scenarios, attempts))).toEqual({
      graded: 4,
      retired: 0,
      total: 4,
      average: 67, // (90 + 41 + 60 + 75) / 4 = 66.5
      strongest: { skill: 'Earning 30 seconds', score: 90 },
      weakest: { skill: 'Pricing pushback', score: 51 }, // (41 + 60) / 2 = 50.5
    })
  })

  it('names no weakest skill when only one skill is graded', () => {
    const summary = summarizeRound(roundMoments(ids, scenarios, [graded('price', 70)]))
    expect(summary.strongest).toEqual({ skill: 'Pricing pushback', score: 70 })
    expect(summary.weakest).toBeNull()
    expect(summary.graded).toBe(1)
  })

  it('breaks ties between skills by name, so the summary never changes between views', () => {
    const attempts = [graded('open', 70), graded('close', 70)]
    const summary = summarizeRound(roundMoments(ids, scenarios, attempts))
    expect(summary.strongest!.skill).toBe('Earning 30 seconds')
    expect(summary.weakest!.skill).toBe('Next steps')
  })
})

describe('a moment whose scenario is retired after the round was drawn', () => {
  const retiredPrice = scenarios.map((s) =>
    s.id === 'price' ? { ...s, archived_at: '2026-12-19T12:00:00Z' } : s,
  )

  it('is skipped: it counts as done and the round moves past it', () => {
    const moments = roundMoments(ids, retiredPrice, [graded('open', 80)])
    expect(moments[1]!.retired).toBe(true)
    expect(momentDone(moments[1]!)).toBe(true)
    expect(currentMoment(moments)).toBe(2)
    const rest = [graded('open', 80), graded('price-2', 60), graded('close', 70)]
    expect(currentMoment(roundMoments(ids, retiredPrice, rest))).toBeNull()
  })

  it('stays out of the average and the skills, and is counted as retired', () => {
    const attempts = [graded('open', 80), graded('price-2', 40), graded('close', 60)]
    expect(summarizeRound(roundMoments(ids, retiredPrice, attempts))).toEqual({
      graded: 3,
      retired: 1,
      total: 4,
      average: 60,
      strongest: { skill: 'Earning 30 seconds', score: 80 },
      weakest: { skill: 'Pricing pushback', score: 40 },
    })
  })

  it('keeps a score it earned before it was retired', () => {
    const moments = roundMoments(ids, retiredPrice, [graded('price', 55)])
    expect(moments[1]!.retired).toBe(false)
    expect(summarizeRound(moments).average).toBe(55)
  })

  it('is still waited for while an answer to it is grading', () => {
    const moments = roundMoments(
      ids,
      retiredPrice,
      [graded('open', 80)],
      [live('price', 'pending')],
    )
    expect(moments[1]!.retired).toBe(false)
    expect(currentMoment(moments)).toBe(1)
  })
})

describe('ungraded attempts', () => {
  it('holds the moment while an answer is grading, so it is never offered twice', () => {
    const moments = roundMoments(ids, scenarios, [], [live('open', 'pending')])
    expect(currentMoment(moments)).toBe(0)
    expect(moments[0]!.live).toEqual(live('open', 'pending'))
  })

  it('frees the moment after a failed attempt, and a graded attempt wins over both', () => {
    const failed = roundMoments(ids, scenarios, [], [live('open', 'failed')])
    expect(failed[0]!.live?.status).toBe('failed')
    expect(momentDone(failed[0]!)).toBe(false)
    const graded80 = roundMoments(ids, scenarios, [graded('open', 80)], [live('open', 'failed')])
    expect(graded80[0]!.live).toBeNull()
  })
})

describe('roundStartError', () => {
  it('adds when the daily limit frees a slot, in local time', () => {
    const now = new Date('2026-12-19T10:00:00')
    const resetsAt = new Date('2026-12-19T14:30:00').toISOString()
    expect(roundStartError({ error: 'Limit.', resetsAt }, now)).toMatch(
      /^Limit\. You can start another at .*2.*30/,
    )
    expect(roundStartError({ error: 'Limit.' }, now)).toBe('Limit.')
    expect(roundStartError({ error: null }, now)).toBeNull()
  })
})
