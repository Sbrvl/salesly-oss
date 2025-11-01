import { describe, expect, it } from 'vitest'
import {
  attemptRequestSchema,
  coachConfigSchema,
  deleteAccountSchema,
  escapeLike,
  profileSchema,
  scenarioFiltersSchema,
  scoreFeedbackSchema,
} from './schemas'

const id = '6f1c5a4e-8f6b-4c1e-9d3a-2b7e4f0a9c11'

describe('profileSchema', () => {
  it('trims, nulls empty text and coerces the weekly goal from form data', () => {
    expect(
      profileSchema.parse({
        display_name: '  Sam ',
        focus: 'sales',
        role_title: '',
        context: ' ',
        weekly_goal: '3',
      }),
    ).toEqual({
      display_name: 'Sam',
      focus: 'sales',
      role_title: null,
      context: null,
      weekly_goal: 3,
    })
  })

  it('rejects an unknown focus and an out-of-range goal', () => {
    const result = profileSchema.safeParse({ focus: 'admin', weekly_goal: '40' })
    expect(result.success).toBe(false)
    expect(result.error?.issues.map((issue) => issue.path[0])).toEqual(
      expect.arrayContaining(['focus', 'weekly_goal']),
    )
  })
})

describe('attemptRequestSchema', () => {
  it('accepts a text answer', () => {
    expect(attemptRequestSchema.parse({ scenario_id: id, mode: 'text', answer: ' Hi ' })).toEqual({
      scenario_id: id,
      mode: 'text',
      answer: 'Hi',
    })
  })

  it('rejects unknown keys so clients cannot pass user_id or a score', () => {
    expect(
      attemptRequestSchema.safeParse({ scenario_id: id, mode: 'text', answer: 'x', score: 100 })
        .success,
    ).toBe(false)
  })

  it('rejects empty and oversized answers', () => {
    expect(
      attemptRequestSchema.safeParse({ scenario_id: id, mode: 'text', answer: '  ' }).success,
    ).toBe(false)
    expect(
      attemptRequestSchema.safeParse({ scenario_id: id, mode: 'text', answer: 'a'.repeat(4001) })
        .success,
    ).toBe(false)
  })
})

describe('scoreFeedbackSchema and deleteAccountSchema', () => {
  it('validates feedback', () => {
    expect(
      scoreFeedbackSchema.safeParse({ attempt_id: id, agrees: false, note: 'too harsh' }).success,
    ).toBe(true)
    expect(scoreFeedbackSchema.safeParse({ attempt_id: 'nope', agrees: true }).success).toBe(false)
  })

  it('requires the exact confirmation word', () => {
    expect(deleteAccountSchema.safeParse({ confirm: 'delete' }).success).toBe(true)
    expect(deleteAccountSchema.safeParse({ confirm: 'Delete ' }).success).toBe(false)
  })
})

describe('scenarioFiltersSchema', () => {
  it('keeps valid filters and drops malformed ones', () => {
    expect(
      scenarioFiltersSchema.parse({
        kind: 'sales',
        topic: 'Pricing',
        difficulty: '2',
        q: ' budget ',
      }),
    ).toEqual({ kind: 'sales', topic: 'Pricing', difficulty: 2, q: 'budget' })
    expect(
      scenarioFiltersSchema.parse({ kind: 'all', difficulty: '9', q: ['a', 'b'], topic: '' }),
    ).toEqual({
      kind: undefined,
      topic: undefined,
      difficulty: undefined,
      q: undefined,
    })
  })
})

describe('escapeLike', () => {
  it('escapes LIKE wildcards and backslashes', () => {
    expect(escapeLike('100%_off\\')).toBe('100\\%\\_off\\\\')
  })
})

describe('coachConfigSchema', () => {
  // The exact body the coach returns: pydantic serialises Decimal as a string.
  const body = {
    grader_model: 'openai/gpt-6.1-terra',
    coach_model: 'anthropic/claude-haiku-5.5',
    voice_enabled: false,
    daily_attempt_limit: 20,
    max_answer_chars: 4000,
    estimated_cost_usd_per_attempt: '0.0042',
  }

  it('parses the coach response and turns the Decimal string into a number', () => {
    expect(coachConfigSchema.parse(body)).toEqual({
      ...body,
      estimated_cost_usd_per_attempt: 0.0042,
    })
  })

  it('rejects the old field names', () => {
    expect(
      coachConfigSchema.safeParse({
        model: 'x',
        voice_enabled: true,
        estimated_cost_usd: 0.01,
        daily_attempt_limit: 5,
      }).success,
    ).toBe(false)
  })

  it('rejects a cost that is not a number', () => {
    expect(
      coachConfigSchema.safeParse({ ...body, estimated_cost_usd_per_attempt: 'free' }).success,
    ).toBe(false)
  })
})
