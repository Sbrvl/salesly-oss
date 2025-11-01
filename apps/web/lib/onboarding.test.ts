import { describe, expect, it } from 'vitest'
import {
  answerForKey,
  advancesOnEnter,
  canContinue,
  filterChips,
  initialOnboarding,
  onboardingReducer,
  pickFirstScenario,
  progressPercent,
  replyFor,
  restoreOnboarding,
  type ScenarioCandidate,
} from './onboarding'

describe('onboardingReducer', () => {
  it('does not leave a step until it is answered', () => {
    const state = onboardingReducer(initialOnboarding, { type: 'next' })
    expect(state.index).toBe(0)
    expect(canContinue(state)).toBe(false)
  })

  it('walks forward and back, and stops at both ends', () => {
    let state = onboardingReducer(initialOnboarding, { type: 'back' })
    expect(state.index).toBe(0)
    state = onboardingReducer(state, { type: 'answer', patch: { focus: 'sales' } })
    state = onboardingReducer(state, { type: 'next' })
    expect(state.index).toBe(1)
    state = onboardingReducer(state, { type: 'answer', patch: { role: 'AE' } })
    state = onboardingReducer(state, { type: 'next' })
    state = onboardingReducer(state, { type: 'next' })
    expect(state.index).toBe(3)
    expect(onboardingReducer(state, { type: 'next' }).index).toBe(3)
    expect(onboardingReducer(state, { type: 'back' }).index).toBe(2)
  })

  it('clears the role when the focus changes, and keeps it otherwise', () => {
    let state = onboardingReducer(initialOnboarding, { type: 'answer', patch: { focus: 'sales' } })
    state = onboardingReducer(state, { type: 'answer', patch: { role: 'SDR' } })
    expect(
      onboardingReducer(state, { type: 'answer', patch: { focus: 'sales' } }).answers.role,
    ).toBe('SDR')
    expect(
      onboardingReducer(state, { type: 'answer', patch: { focus: 'interview' } }).answers.role,
    ).toBe('')
  })

  it('needs at least two characters of role', () => {
    const state = { index: 1, answers: { ...initialOnboarding.answers, focus: 'sales' as const } }
    expect(canContinue({ ...state, answers: { ...state.answers, role: ' a ' } })).toBe(false)
    expect(canContinue({ ...state, answers: { ...state.answers, role: 'AE' } })).toBe(true)
  })

  it('jumps to a step only as far as the answers allow', () => {
    let state = onboardingReducer(initialOnboarding, { type: 'answer', patch: { focus: 'sales' } })
    expect(onboardingReducer(state, { type: 'goto', index: 3 }).index).toBe(1)
    state = onboardingReducer(state, { type: 'answer', patch: { role: 'SDR' } })
    expect(onboardingReducer(state, { type: 'goto', index: 3 }).index).toBe(3)
    expect(onboardingReducer(state, { type: 'goto', index: 9 }).index).toBe(3)
    expect(onboardingReducer(state, { type: 'goto', index: -1 }).index).toBe(0)
  })

  it('reports progress that grows and never reaches 100 before the first rep', () => {
    expect([0, 1, 2, 3].map(progressPercent)).toEqual([20, 40, 60, 80])
  })
})

describe('filterChips', () => {
  it('returns the first chips of the focus when nothing is typed', () => {
    expect(filterChips('interview', '')).toHaveLength(4)
    expect(filterChips('interview', '')[0]).toBe('Software engineer')
  })

  it('keeps chips that contain every typed word, in any case', () => {
    expect(filterChips('sales', 'EXEC account')).toEqual(['Account executive'])
    expect(filterChips('sales', 'zzz')).toEqual([])
  })

  it('hides the chips once the text is one of them', () => {
    expect(filterChips('interview', 'product manager ')).toEqual([])
  })
})

describe('replyFor', () => {
  it('stays quiet until there is an answer', () => {
    expect(replyFor('focus', initialOnboarding.answers)).toBeNull()
    expect(replyFor('role', initialOnboarding.answers)).toBeNull()
  })

  it('turns the weekly goal into minutes', () => {
    expect(replyFor('goal', { ...initialOnboarding.answers, goal: 5 })).toContain('25 minutes')
  })
})

describe('pickFirstScenario', () => {
  const scenario = (patch: Partial<ScenarioCandidate>): ScenarioCandidate => ({
    slug: 'x',
    kind: 'sales',
    difficulty: 1,
    title: 'X',
    topic: 'Pricing',
    skill: 'Discovery',
    ...patch,
  })
  const scenarios = [
    scenario({ slug: 'hard', difficulty: 2, title: 'A renewal at risk', topic: 'Renewals' }),
    scenario({ slug: 'budget', title: 'B no budget' }),
    scenario({ slug: 'renewal', title: 'C late renewal', topic: 'Renewals' }),
    scenario({ slug: 'tell-me', kind: 'interview', title: 'Tell me about yourself' }),
  ]

  it('picks the easiest scenario of the focus, first by title', () => {
    expect(pickFirstScenario(scenarios, { focus: 'sales', role: '', context: '' })?.slug).toBe(
      'budget',
    )
    expect(pickFirstScenario(scenarios, { focus: 'interview', role: '', context: '' })?.slug).toBe(
      'tell-me',
    )
  })

  it('prefers an easy scenario that matches the role or context', () => {
    const answers = { focus: 'sales' as const, role: 'CSM handling renewals', context: '' }
    expect(pickFirstScenario(scenarios, answers)?.slug).toBe('renewal')
  })

  it('returns null when the focus has no scenarios', () => {
    expect(
      pickFirstScenario(scenarios.slice(0, 1), { focus: 'interview', role: '', context: '' }),
    ).toBeNull()
  })
})

describe('answerForKey', () => {
  const answers = { ...initialOnboarding.answers, focus: 'interview' as const }

  it('maps number keys to the options of each step', () => {
    expect(answerForKey('focus', '2', answers)).toEqual({ focus: 'interview' })
    expect(answerForKey('goal', '3', answers)).toEqual({ goal: 5 })
    expect(answerForKey('role', '1', answers)).toEqual({ role: 'Software engineer' })
  })

  it('ignores keys with no option behind them', () => {
    expect(answerForKey('focus', '3', answers)).toBeNull()
    expect(answerForKey('goal', '0', answers)).toBeNull()
    expect(answerForKey('context', '1', answers)).toBeNull()
    expect(answerForKey('goal', 'a', answers)).toBeNull()
  })
})

describe('restoreOnboarding', () => {
  const saved = {
    index: 2,
    answers: { focus: 'interview', role: 'Designer', context: '', goal: 5 },
  }

  it('restores a saved draft and its step', () => {
    expect(restoreOnboarding(JSON.stringify(saved))).toEqual(saved)
  })

  it('falls back to a fresh start on anything malformed', () => {
    expect(restoreOnboarding(null)).toEqual(initialOnboarding)
    expect(restoreOnboarding('{not json')).toEqual(initialOnboarding)
    expect(
      restoreOnboarding(JSON.stringify({ ...saved, answers: { ...saved.answers, goal: 4 } })),
    ).toEqual(initialOnboarding)
  })

  it('never restores past the first unanswered step', () => {
    const draft = { index: 3, answers: { ...saved.answers, role: '' } }
    expect(restoreOnboarding(JSON.stringify(draft)).index).toBe(1)
  })
})

describe('advancesOnEnter', () => {
  const enter = { key: 'Enter', shiftKey: false, isComposing: false, repeat: false, keyCode: 13 }

  it('advances on a plain Enter', () => {
    expect(advancesOnEnter(enter)).toBe(true)
  })

  it('ignores Enter that commits an IME composition, repeats, or adds a line', () => {
    expect(advancesOnEnter({ ...enter, isComposing: true })).toBe(false)
    expect(advancesOnEnter({ ...enter, keyCode: 229 })).toBe(false)
    expect(advancesOnEnter({ ...enter, repeat: true })).toBe(false)
    expect(advancesOnEnter({ ...enter, shiftKey: true })).toBe(false)
    expect(advancesOnEnter({ ...enter, key: 'a' })).toBe(false)
  })
})
