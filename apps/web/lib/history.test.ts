import { describe, expect, it } from 'vitest'
import { appendPage, groupByScenario, pageOf } from './history'

describe('groupByScenario', () => {
  it('groups per scenario, newest group and newest attempt first', () => {
    const groups = groupByScenario([
      { id: 1, scenario_id: 'a', created_at: '2026-12-01' },
      { id: 2, scenario_id: 'b', created_at: '2026-12-02' },
      { id: 3, scenario_id: 'a', created_at: '2026-12-03' },
    ])
    expect(groups.map((g) => [g.scenarioId, g.attempts.map((a) => a.id)])).toEqual([
      ['a', [3, 1]],
      ['b', [2]],
    ])
  })
})

describe('pageOf', () => {
  const rows = ['d', 'c', 'b'].map((id, index) => ({ id, created_at: `2026-12-0${3 - index}` }))

  it('returns a cursor at the last shown row when there is more', () => {
    expect(pageOf(rows, 2)).toEqual({
      items: rows.slice(0, 2),
      next: { createdAt: '2026-12-02', id: 'c' },
    })
  })

  it('has no cursor on the last page', () => {
    expect(pageOf(rows, 3).next).toBeNull()
  })
})

describe('appendPage', () => {
  it('skips rows that are already shown', () => {
    expect(appendPage([{ id: 'a' }, { id: 'b' }], [{ id: 'b' }, { id: 'c' }])).toEqual([
      { id: 'a' },
      { id: 'b' },
      { id: 'c' },
    ])
  })
})
