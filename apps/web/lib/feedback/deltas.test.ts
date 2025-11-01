import { describe, expect, it } from 'vitest'
import { criterionDeltas, describeDelta } from './deltas'

describe('criterionDeltas', () => {
  it('compares each criterion with the parent attempt', () => {
    const deltas = criterionDeltas(
      [
        { id: 'ack', label: 'Acknowledges', level: 2 },
        { id: 'new', label: 'New', level: 1 },
      ],
      [{ id: 'ack', label: 'Acknowledges', level: 0 }],
    )
    expect(deltas).toEqual([
      { id: 'ack', label: 'Acknowledges', before: 0, after: 2, change: 2 },
      { id: 'new', label: 'New', before: null, after: 1, change: null },
    ])
    expect(describeDelta(deltas[0])).toBe('Missing to Solid')
    expect(describeDelta(deltas[1])).toBe('Developing')
    expect(describeDelta({ ...deltas[0], before: 2 })).toBe('Solid, unchanged')
  })
})
