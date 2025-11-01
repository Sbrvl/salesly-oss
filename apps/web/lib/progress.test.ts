import { describe, expect, it } from 'vitest'
import { goalProgress, startOfWeek, trend } from './progress'

describe('startOfWeek', () => {
  it('returns Monday 00:00 UTC', () => {
    expect(startOfWeek(new Date('2026-12-19T15:00:00Z')).toISOString()).toBe(
      '2026-12-14T00:00:00.000Z',
    )
    expect(startOfWeek(new Date('2026-12-14T00:00:00Z')).toISOString()).toBe(
      '2026-12-14T00:00:00.000Z',
    )
    expect(startOfWeek(new Date('2026-12-20T23:59:00Z')).toISOString()).toBe(
      '2026-12-14T00:00:00.000Z',
    )
  })
})

describe('trend', () => {
  it.each([
    [60, 70, 'up'],
    [60, 50, 'down'],
    [60, 61, 'flat'],
    [null, 50, null],
  ] as const)('average %s, last %s -> %s', (average, last, expected) => {
    expect(trend(average, last)).toBe(expected)
  })
})

describe('goalProgress', () => {
  it('clamps between 0 and 1', () => {
    expect(goalProgress(2, 4)).toBe(0.5)
    expect(goalProgress(9, 4)).toBe(1)
    expect(goalProgress(1, 0)).toBe(0)
  })
})
