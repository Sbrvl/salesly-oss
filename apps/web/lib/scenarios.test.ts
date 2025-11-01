import { describe, expect, it } from 'vitest'
import { callStages, groupByCallStage, stageLabelOf } from './scenarios'

describe('groupByCallStage', () => {
  const at = (slug: string, call_stage: string | null) => ({ slug, call_stage })

  it('orders groups as a call runs, whatever order the scenarios come in', () => {
    const groups = groupByCallStage([
      at('close', 'closing'),
      at('price', 'pricing'),
      at('open', 'opener'),
      at('tech', 'technical'),
      at('gate', 'gatekeeper'),
    ])
    expect(groups.map(({ stage }) => stage)).toEqual([
      'opener',
      'gatekeeper',
      'technical',
      'pricing',
      'closing',
    ])
  })

  it('keeps each group in the order given and counts it', () => {
    const groups = groupByCallStage([at('b', 'objection'), at('a', 'objection'), at('c', 'opener')])
    expect(groups).toEqual([
      { stage: 'opener', items: [at('c', 'opener')] },
      { stage: 'objection', items: [at('b', 'objection'), at('a', 'objection')] },
    ])
  })

  it('leaves out scenarios with no known stage', () => {
    expect(groupByCallStage([at('old', null), at('odd', 'small-talk')])).toEqual([])
  })

  it('lists all eight stages', () => {
    expect(callStages).toHaveLength(8)
  })
})

describe('stageLabelOf', () => {
  it('names the stage of an active scenario and labels a retired one', () => {
    expect(stageLabelOf({ call_stage: 'pricing', archived_at: null })).toBe('Pricing')
    expect(stageLabelOf({ call_stage: null, archived_at: '2026-12-19T00:00:00Z' })).toBe(
      'Retired scenario',
    )
    expect(stageLabelOf({ call_stage: 'pricing', archived_at: '2026-12-19T00:00:00Z' })).toBe(
      'Retired scenario',
    )
  })
})
