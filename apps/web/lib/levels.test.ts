import { describe, expect, it } from 'vitest'
import { levelForScore } from './levels'

describe('levelForScore', () => {
  it.each([
    [0, 0],
    [16, 0],
    [17, 1],
    [49, 1],
    [50, 2],
    [83, 2],
    [84, 3],
    [100, 3],
    [-5, 0],
    [140, 3],
  ])('%i -> level %i', (score, level) => {
    expect(levelForScore(score)).toBe(level)
  })
})
