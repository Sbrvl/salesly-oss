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
  stepOfField,
  onboardingSteps,
  type OnboardingState,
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
    state = onboardingReducer(state, { type: 'answer', patch: { area: 'ai' } })
    state = onboardingReducer(state, { type: 'next' })
    expect(state.index).toBe(1)
    state = onboardingReducer(state, { type: 'answer', patch: { role: 'AE' } })
    state = onboardingReducer(state, { type: 'next' })
    state = onboardingReducer(state, {
      type: 'answer',
      patch: { productName: 'Northwind', productSummary: 'A vector database for AI search.' },
    })
    state = onboardingReducer(state, { type: 'next' })
    expect(state.index).toBe(3)
    expect(onboardingReducer(state, { type: 'next' }).index).toBe(3)
    expect(onboardingReducer(state, { type: 'back' }).index).toBe(2)
  })

  it('keeps the role when the product area changes', () => {
    let state = onboardingReducer(initialOnboarding, { type: 'answer', patch: { area: 'ai' } })
    state = onboardingReducer(state, { type: 'answer', patch: { role: 'SDR/BDR' } })
    expect(onboardingReducer(state, { type: 'answer', patch: { area: 'data' } }).answers.role).toBe(
      'SDR/BDR',
    )
  })

  it('cannot skip the product step: a name of 2-60 and a summary of 10-200 characters', () => {
    const answers = { ...initialOnboarding.answers, area: 'ai' as const, role: 'AE' }
    const at = (productName: string, productSummary: string) =>
      canContinue({ index: 2, answers: { ...answers, productName, productSummary } })
    expect(at('', '')).toBe(false)
    expect(at('N', 'A vector database for AI search.')).toBe(false)
    expect(at('Northwind', 'Too short')).toBe(false)
    expect(at('Northwind', '  Vector DB.  ')).toBe(true) // 10 once trimmed
    expect(at('N'.repeat(61), 'A vector database for AI search.')).toBe(false)
    expect(at('Northwind', 'x'.repeat(201))).toBe(false)
    const state = onboardingReducer({ index: 2, answers }, { type: 'next' })
    expect(state.index).toBe(2)
  })

  it('needs a role of 2 to 60 characters', () => {
    const state = { index: 1, answers: { ...initialOnboarding.answers, area: 'ai' as const } }
    expect(canContinue({ ...state, answers: { ...state.answers, role: 'x'.repeat(61) } })).toBe(
      false,
    )
  })

  it('needs at least two characters of role', () => {
    const state = { index: 1, answers: { ...initialOnboarding.answers, area: 'ai' as const } }
    expect(canContinue({ ...state, answers: { ...state.answers, role: ' a ' } })).toBe(false)
    expect(canContinue({ ...state, answers: { ...state.answers, role: 'AE' } })).toBe(true)
  })

  it('jumps to a step only as far as the answers allow', () => {
    let state = onboardingReducer(initialOnboarding, { type: 'answer', patch: { area: 'ai' } })
    expect(onboardingReducer(state, { type: 'goto', index: 3 }).index).toBe(1)
    state = onboardingReducer(state, { type: 'answer', patch: { role: 'SDR' } })
    expect(onboardingReducer(state, { type: 'goto', index: 3 }).index).toBe(2)
    state = onboardingReducer(state, {
      type: 'answer',
      patch: { productName: 'Northwind', productSummary: 'A vector database for AI search.' },
    })
    expect(onboardingReducer(state, { type: 'goto', index: 3 }).index).toBe(3)
    expect(onboardingReducer(state, { type: 'goto', index: 9 }).index).toBe(3)
    expect(onboardingReducer(state, { type: 'goto', index: -1 }).index).toBe(0)
  })

  it('reports progress that grows and never reaches 100 before the first rep', () => {
    expect([0, 1, 2, 3].map(progressPercent)).toEqual([20, 40, 60, 80])
  })
})

describe('filterChips', () => {
  it('offers the four tech sales roles when nothing is typed', () => {
    expect(filterChips('')).toEqual(['SDR/BDR', 'Account executive', 'Sales engineer', 'Founder'])
  })

  it('keeps chips that contain every typed word, in any case', () => {
    expect(filterChips('EXEC account')).toEqual(['Account executive'])
    expect(filterChips('sales')).toEqual(['Sales engineer'])
    expect(filterChips('zzz')).toEqual([])
  })

  it('hides the chips once the text is one of them', () => {
    expect(filterChips('sales engineer ')).toEqual([])
  })
})

describe('replyFor', () => {
  it('stays quiet until there is an answer', () => {
    expect(replyFor('area', initialOnboarding.answers)).toBeNull()
    expect(replyFor('role', initialOnboarding.answers)).toBeNull()
  })

  it('speaks to the product area once one is picked', () => {
    expect(replyFor('area', { ...initialOnboarding.answers, area: 'devtools' })).toContain(
      'engineer',
    )
  })

  it('turns the weekly goal into minutes', () => {
    expect(replyFor('goal', { ...initialOnboarding.answers, goal: 5 })).toContain('25 minutes')
  })
})

describe('pickFirstScenario', () => {
  const scenario = (patch: Partial<ScenarioCandidate>): ScenarioCandidate => ({
    slug: 'x',
    product_area: 'ai',
    call_stage: 'discovery',
    difficulty: 1,
    title: 'X',
    topic: 'Usage',
    skill: 'Qualifying pain',
    ...patch,
  })
  const scenarios = [
    scenario({ slug: 'hard-opener', difficulty: 2, call_stage: 'opener', title: 'A cold open' }),
    scenario({ slug: 'discovery', title: 'B current stack' }),
    scenario({ slug: 'objection', call_stage: 'objection', title: 'D built in-house' }),
    scenario({ slug: 'opener', call_stage: 'opener', title: 'C thirty seconds', topic: 'Latency' }),
    scenario({ slug: 'data-opener', product_area: 'data', call_stage: 'opener', title: 'A data' }),
  ]

  it('picks an easy opener or objection in the product area, first by title', () => {
    expect(pickFirstScenario(scenarios, { area: 'ai', role: '', productSummary: '' })?.slug).toBe(
      'opener',
    )
    expect(pickFirstScenario(scenarios, { area: 'data', role: '', productSummary: '' })?.slug).toBe(
      'data-opener',
    )
  })

  it('never trades a harder scenario for a preferred stage', () => {
    const pool = scenarios.filter(({ slug }) => slug === 'hard-opener' || slug === 'discovery')
    expect(pickFirstScenario(pool, { area: 'ai', role: '', productSummary: '' })?.slug).toBe(
      'discovery',
    )
  })

  it('among preferred stages, prefers one that matches the role or context', () => {
    const answers = {
      area: 'ai' as const,
      role: 'Founder',
      productSummary: 'Teams that built it in-house',
    }
    expect(pickFirstScenario(scenarios, answers)?.slug).toBe('objection')
  })

  it('returns null when the product area has no scenarios', () => {
    expect(pickFirstScenario(scenarios, { area: 'cloud', role: '', productSummary: '' })).toBeNull()
  })
})

describe('answerForKey', () => {
  const answers = { ...initialOnboarding.answers, area: 'ai' as const }

  it('maps number keys 1 to 6 to the product areas, in order', () => {
    expect(['1', '2', '3', '4', '5', '6'].map((key) => answerForKey('area', key, answers))).toEqual(
      ['saas', 'ai', 'data', 'security', 'devtools', 'cloud'].map((area) => ({ area })),
    )
  })

  it('maps number keys to the options of the other steps', () => {
    expect(answerForKey('goal', '3', answers)).toEqual({ goal: 5 })
    expect(answerForKey('role', '3', answers)).toEqual({ role: 'Sales engineer' })
  })

  it('ignores keys with no option behind them', () => {
    expect(answerForKey('area', '7', answers)).toBeNull()
    expect(answerForKey('goal', '0', answers)).toBeNull()
    expect(answerForKey('product', '1', answers)).toBeNull()
    expect(answerForKey('goal', 'a', answers)).toBeNull()
  })
})

describe('restoreOnboarding', () => {
  const saved = {
    index: 2,
    answers: {
      area: 'security',
      role: 'Sales engineer',
      productName: 'Gatekeep ID',
      productSummary: 'Identity threat detection for IT teams.',
      goal: 5,
    },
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
    // A draft from before the tech sales pivot has a focus and no product area.
    expect(
      restoreOnboarding(
        JSON.stringify({ index: 1, answers: { focus: 'sales', role: 'AE', context: '', goal: 3 } }),
      ),
    ).toEqual(initialOnboarding)
  })

  it('never restores past the first unanswered step', () => {
    const draft = { index: 3, answers: { ...saved.answers, role: '' } }
    expect(restoreOnboarding(JSON.stringify(draft)).index).toBe(1)
    const noProduct = { index: 3, answers: { ...saved.answers, productSummary: 'Too short' } }
    expect(restoreOnboarding(JSON.stringify(noProduct)).index).toBe(2)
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

describe('validation shared with the server', () => {
  const at = (
    step: (typeof onboardingSteps)[number],
    patch: Partial<OnboardingState['answers']>,
  ) => ({
    index: onboardingSteps.indexOf(step),
    answers: { ...initialOnboarding.answers, area: 'ai' as const, ...patch },
  })

  it('counts a product name after braces and control characters are removed, like the server', () => {
    expect(
      canContinue(at('product', { productName: '{}X', productSummary: 'A vector database.' })),
    ).toBe(false)
    expect(
      canContinue(at('product', { productName: 'A  {B}', productSummary: 'A vector database.' })),
    ).toBe(true)
    expect(
      canContinue(at('product', { productName: 'Vector', productSummary: '{{{{{{{{{{short' })),
    ).toBe(false)
  })

  it('keeps braces in a role, which never fills a placeholder', () => {
    expect(canContinue(at('role', { role: '{}' }))).toBe(true)
    expect(canContinue(at('role', { role: ' \n ' }))).toBe(false)
  })

  it('maps every profile field to the step that asks for it', () => {
    expect(stepOfField).toEqual({
      product_area: 0,
      role_title: 1,
      product_name: 2,
      product_summary: 2,
      weekly_goal: 3,
    })
  })
})
