import { describe, expect, it } from 'vitest'
import {
  pickRound,
  rankScenarios,
  recommend,
  roleKind,
  seededHash,
  stageWeight,
  targetLevel,
  weakestSkill,
  type Candidate,
  type PastAttempt,
} from './recommend'

const now = new Date('2026-12-19T12:00:00Z')
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString()

const scenario = (patch: Partial<Candidate> & { id: string }): Candidate => ({
  slug: patch.id,
  title: patch.id,
  skill: 'Handling the brush-off',
  difficulty: 1,
  call_stage: 'objection',
  product_area: 'ai',
  ...patch,
})

let attemptId = 0
const attempt = (patch: Partial<PastAttempt>): PastAttempt => ({
  id: String(attemptId++).padStart(4, '0'),
  scenario_id: 'old',
  skill: 'Handling the brush-off',
  difficulty: 1,
  score: 55,
  created_at: daysAgo(30),
  retired: false,
  ...patch,
})

const input = (
  scenarios: Candidate[],
  attempts: PastAttempt[] = [],
  role = 'Founder',
  seed = 1,
) => ({
  scenarios,
  area: 'ai' as const,
  role,
  attempts,
  now,
  seed,
})
const order = (picks: { scenario: Candidate }[]) => picks.map(({ scenario }) => scenario.id)

// md5('1:a'), md5('1:b'), ... start 2c1119fa, 908f0e66, 76af510c and e85b1414: unweighted, the
// seed-1 draw orders a, c, b, d.
const abcd = ['a', 'b', 'c', 'd'].map((id) => scenario({ id }))

describe('seededHash', () => {
  it('is the first 8 hex digits of md5("<seed>:<id>"), as the database computes it', () => {
    expect(seededHash(1, 'a')).toBe(0x2c1119fa)
    expect(seededHash(42, 'b')).toBe(0x85b4b230)
  })
})

describe('roleKind', () => {
  it.each([
    ['SDR/BDR', 'sdr'],
    [' sdr/bdr ', 'sdr'],
    ['Account executive', 'ae'],
    ['Sales engineer', 'se'],
    ['Founder', 'founder'],
    // Free text weighs every stage the same, as the database's round picker does.
    ['Senior BDR', 'founder'],
    ['Head of growth', 'founder'],
  ])('reads %s as %s', (role, kind) => {
    expect(roleKind(role)).toBe(kind)
  })
})

describe('stageWeight', () => {
  it.each([
    ['sdr', ['opener', 'gatekeeper', 'discovery', 'objection'], ['technical', 'pricing']],
    ['ae', ['discovery', 'objection', 'pricing', 'closing'], ['opener', 'procurement']],
    ['se', ['technical', 'procurement', 'discovery', 'objection'], ['gatekeeper', 'closing']],
  ] as const)('weights the stages %s meets most three to one', (role, heavy, light) => {
    for (const stage of heavy) expect(stageWeight(role, stage)).toBe(3)
    for (const stage of light) expect(stageWeight(role, stage)).toBe(1)
  })

  it('weighs every stage equally for a founder', () => {
    for (const stage of ['opener', 'technical', 'closing']) {
      expect(stageWeight('founder', stage)).toBe(1)
    }
  })

  it('divides the draw, so a role stage moves up', () => {
    expect(order(rankScenarios(input(abcd), 1).ranked)).toEqual(['a', 'c', 'b', 'd'])
    // b is pricing, an AE stage: 0x908f0e66 / 3 = 808431479 lands between a and c.
    const pool = abcd.map((s) => (s.id === 'b' ? { ...s, call_stage: 'pricing' } : s))
    const notAe = pool.map((s) => (s.id === 'b' ? s : { ...s, call_stage: 'opener' }))
    expect(order(rankScenarios(input(notAe, [], 'Account executive'), 1).ranked)).toEqual([
      'a',
      'b',
      'c',
      'd',
    ])
  })
})

describe('targetLevel', () => {
  it('starts at the first level', () => {
    expect(targetLevel([])).toEqual({ level: 1, moved: null })
  })

  it('moves up after two scores of 70 or more at the current level', () => {
    const one = [attempt({ score: 70, created_at: daysAgo(3) })]
    expect(targetLevel(one).level).toBe(1)
    const two = [...one, attempt({ score: 90, created_at: daysAgo(2) })]
    expect(targetLevel(two)).toEqual({ level: 2, moved: 'up' })
  })

  it('counts only scores at the current level toward a move', () => {
    const attempts = [
      attempt({ score: 80, difficulty: 2, created_at: daysAgo(3) }),
      attempt({ score: 80, difficulty: 3, created_at: daysAgo(2) }),
      attempt({ score: 80, difficulty: 1, created_at: daysAgo(1) }),
    ]
    expect(targetLevel(attempts).level).toBe(1)
  })

  it('steps up twice, never past the top, and back down after two scores under 40', () => {
    const at = (difficulty: number, score: number, day: number) =>
      attempt({ difficulty, score, created_at: daysAgo(day) })
    const climb = [
      at(1, 75, 9),
      at(1, 80, 8),
      at(2, 72, 7),
      at(2, 95, 6),
      at(3, 90, 5),
      at(3, 99, 4),
    ]
    expect(targetLevel(climb)).toEqual({ level: 3, moved: 'up' })
    expect(targetLevel([...climb, at(3, 39, 3), at(3, 10, 2)])).toEqual({ level: 2, moved: 'down' })
  })

  it('resets both counts even when the level cannot move', () => {
    const at = (score: number, day: number) => attempt({ score, created_at: daysAgo(day) })
    // Two lows at level 1 reset the earlier high, so one more high is not enough to move up.
    expect(targetLevel([at(80, 4), at(30, 3), at(20, 2), at(90, 1)])).toEqual({
      level: 1,
      moved: null,
    })
  })

  it('ignores ungraded attempts and breaks time ties by attempt id', () => {
    const same = daysAgo(1)
    const attempts = [
      attempt({ id: 'b', score: 80, difficulty: 2, created_at: same }),
      attempt({ id: 'a', score: 80, created_at: daysAgo(2) }),
      attempt({ id: 'a2', score: 80, created_at: same }),
      attempt({ score: null, created_at: daysAgo(0) }),
    ]
    // a, then a2 (level 2), then b counts at level 2.
    expect(targetLevel(attempts)).toEqual({ level: 2, moved: 'up' })
  })
})

describe('weakestSkill', () => {
  it('is the lowest average on active scenarios, ties by name', () => {
    expect(weakestSkill([])).toBeNull()
    expect(
      weakestSkill([
        attempt({ skill: 'Pricing pushback', score: 40 }),
        attempt({ skill: 'Pricing pushback', score: 80 }),
        attempt({ skill: 'Discovery', score: 50 }),
        attempt({ skill: 'Next steps', score: null }),
        attempt({ skill: 'Retired library skill', score: 5, retired: true }),
      ]),
    ).toBe('Discovery')
    expect(
      weakestSkill([
        attempt({ skill: 'B', score: 50 }),
        attempt({ skill: 'C', score: 50 }),
        attempt({ skill: 'A', score: 40 }),
        attempt({ skill: 'A', score: 60 }),
      ]),
    ).toBe('A')
  })

  it('doubles the weight of its scenarios', () => {
    // d: 0xe85b1414 / 2 = 1949141514 lands just before c (1991201036).
    const pool = abcd.map((s) => (s.id === 'd' ? { ...s, skill: 'Pricing pushback' } : s))
    const attempts = [attempt({ skill: 'Pricing pushback', score: 20 })]
    const { ranked } = rankScenarios(input(pool, attempts), 1)
    expect(order(ranked)).toEqual(['a', 'd', 'c', 'b'])
    expect(ranked[1]!.reason).toBe('Matches AI · Objection · Weakest skill: Pricing pushback')
  })
})

describe('rankScenarios', () => {
  it('stays in the product area while it has enough', () => {
    const pool = [...abcd, scenario({ id: 'z-data', product_area: 'data' })]
    const { ranked, note } = rankScenarios(input(pool), 4)
    expect(note).toBeNull()
    expect(order(ranked)).not.toContain('z-data')
  })

  it('falls back to every area when the area has fewer than asked for, and says so', () => {
    const pool = [
      scenario({ id: 'a' }),
      ...['b', 'c'].map((id) => scenario({ id, product_area: 'data' })),
    ]
    const { ranked, note } = rankScenarios(input(pool), 3)
    expect(note).toBe('Only 1 AI scenario so far, so this includes other product areas.')
    expect(order(ranked)).toEqual(['a', 'c', 'b'])
    expect(ranked[1]!.reason).toMatch(/^From Data/)
  })

  it('needs no note when there are no other areas to fall back to', () => {
    expect(rankScenarios(input([scenario({ id: 'a' })]), 5).note).toBeNull()
  })

  it('puts the target level before the draw, and says when the level stepped', () => {
    const pool = [scenario({ id: 'a' }), scenario({ id: 'd', difficulty: 2 })]
    expect(recommend(input(pool))!.scenario.id).toBe('a')
    const strong = [attempt({ score: 85 }), attempt({ score: 90, created_at: daysAgo(29) })]
    const next = recommend(input(pool, strong))!
    expect(next.scenario.id).toBe('d')
    expect(next.reason).toBe(
      'Matches AI · Objection · Weakest skill: Handling the brush-off · Intermediate, after two scores of 70 or more',
    )
  })

  it('puts scenarios attempted in the last seven days last, whatever their status', () => {
    const attempts = [
      attempt({ scenario_id: 'a', score: null, created_at: daysAgo(6.9) }),
      attempt({ scenario_id: 'c', created_at: daysAgo(7.1) }),
    ]
    const { ranked } = rankScenarios(input(abcd, attempts), 1)
    expect(order(ranked)).toEqual(['c', 'b', 'd', 'a'])
    expect(ranked[3]!.reason).toContain('Seen this week, nothing newer fits')
  })

  it('changes with the seed and never without it', () => {
    expect(order(rankScenarios(input(abcd, [], 'Founder', 42), 1).ranked)).not.toEqual([
      'a',
      'c',
      'b',
      'd',
    ])
    const twice = () => order(rankScenarios(input(abcd, [], 'Founder', 42), 1).ranked)
    expect(twice()).toEqual(twice())
  })

  it('returns nothing for an empty library', () => {
    expect(recommend(input([]))).toBeNull()
  })

  it('carries the note when the pick comes from another area', () => {
    const elsewhere = [scenario({ id: 'x', product_area: 'data' })]
    expect(recommend(input(elsewhere))!.note).toBe(
      'No AI scenarios yet, so this comes from other product areas.',
    )
    expect(recommend(input(abcd))!.note).toBeNull()
  })
})

describe('pickRound', () => {
  it('takes the first by rank, then orders them as a call runs', () => {
    const stages = { a: 'closing', b: 'opener', c: 'discovery', d: 'opener' }
    const pool = abcd.map((s) => ({ ...s, call_stage: stages[s.id as keyof typeof stages] }))
    // Rank a, c, b, d; the first three in call order: b (opener), c (discovery), a (closing).
    expect(order(pickRound(input(pool), 3).picks)).toEqual(['b', 'c', 'a'])
  })
})
