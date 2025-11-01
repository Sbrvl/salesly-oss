import { describe, expect, it } from 'vitest'
import {
  attemptRequestSchema,
  coachConfigSchema,
  deleteAccountSchema,
  escapeLike,
  profileSchema,
  scenarioFiltersSchema,
  MIN_ANSWER_WORDS,
  scoreFeedbackSchema,
  countWords,
  wordsNeeded,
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
  it('keeps a text answer exactly as typed, since evidence offsets index it', () => {
    expect(attemptRequestSchema.parse({ scenario_id: id, mode: 'text', answer: ' Hi ' })).toEqual({
      scenario_id: id,
      mode: 'text',
      answer: ' Hi ',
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
      attemptRequestSchema.safeParse({ scenario_id: id, mode: 'text', answer: 'a'.repeat(6001) })
        .success,
    ).toBe(false)
  })
})

describe('attemptRequestSchema speech', () => {
  const speech = {
    word_count: 40,
    speaking_seconds: 20,
    words_per_minute: 120,
    filler_count: 1,
    fillers_per_100_words: 2.5,
    fillers: { um: 1 },
    long_pauses: [],
    longest_monologue_seconds: 20,
  }

  it('requires delivery metrics on voice answers and refuses them on text answers', () => {
    const base = { scenario_id: id, answer: 'Hi' }
    expect(attemptRequestSchema.safeParse({ ...base, mode: 'voice', speech }).success).toBe(true)
    expect(attemptRequestSchema.safeParse({ ...base, mode: 'voice' }).success).toBe(false)
    expect(attemptRequestSchema.safeParse({ ...base, mode: 'text', speech }).success).toBe(false)
  })
})

describe('coachConfigSchema', () => {
  it('reads the coach config, including the cost as a decimal string', () => {
    expect(
      coachConfigSchema.parse({
        grader_model: 'g',
        coach_model: 'c',
        voice_enabled: false,
        daily_attempt_limit: 30,
        max_answer_chars: 6000,
        estimated_cost_usd_per_attempt: '0.0042',
      }).estimated_cost_usd_per_attempt,
    ).toBe(0.0042)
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

// The same table is in services/coach/tests/test_api.py: both sides must count alike.
const WORD_COUNTS: [string, string, number][] = [
  ['empty', '', 0],
  ['spaces-only', '   ', 0],
  ['ascii-whitespace', 'one  two\nthree\tfour', 4],
  ['reviewer-separators', 'one\ufefftwo\u200bthree\u3000four\u00a0five\u001csix\u0085seven', 7],
  ['unicode-separators', 'a\u2028b\u2029c\u202fd\u205fe\u1680f\u2000g\u001dh\u001ei\u001fj', 10],
  ['punctuation-only', '. . . . . . . . . . . .', 0],
  ['symbols-only', '-- ... !? , ;', 0],
  ['hyphenated', 'well-known follow-up re-engage', 3],
  ['numbers', '12 3.5 2026 40% #1', 5],
  ['accents-and-fullwidth-digits', 'caf\u00e9 na\u00efve \uff11\uff12', 3],
  ['dash-between-words', 'ok \u2014 sure', 2],
  ['punctuation-attached', 'R&D, Q3: done.', 3],
]

describe('countWords', () => {
  it.each(WORD_COUNTS)('%s', (_, text, words) => {
    expect(countWords(text)).toBe(words)
  })
})

describe('wordsNeeded', () => {
  it('counts the words still missing before the minimum', () => {
    expect(MIN_ANSWER_WORDS).toBe(12)
    expect(wordsNeeded('')).toBe(12)
    expect(wordsNeeded('   ')).toBe(12)
    expect(wordsNeeded('one  two\nthree\tfour')).toBe(8)
  })
  it('is zero at or past the minimum', () => {
    expect(wordsNeeded(Array(12).fill('word').join(' '))).toBe(0)
    expect(wordsNeeded(Array(40).fill('word').join(' '))).toBe(0)
  })
})
