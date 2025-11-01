import { describe, expect, it } from 'vitest'
import type { Level } from './levels'
import { currentMoment, roundMoments, summarizeRound, type GradedAttempt } from './rounds'

const scenario = (id: string, call_stage: string | null, skill = `${id} skill`) => ({
  id,
  call_stage,
  skill,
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
