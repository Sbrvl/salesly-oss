import { z } from 'zod'
import { Constants } from './database.types'
import { profileLimits } from './onboarding'
import { callStages, productAreas } from './scenarios'
import { speechMetricsSchema } from './speech'

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null)

/**
 * Profile text that reaches the coach's prompts: control characters and braces are removed (no
 * placeholder or fence can be smuggled in) and whitespace runs collapse, then the length is checked.
 */
const promptSafeText = (min: number, max: number) =>
  z
    .string()
    .transform((value) => value.replace(/[\x00-\x1f\x7f-\x9f{}]/g, ' '))
    .transform((value) => value.replace(/\s+/g, ' ').trim())
    .pipe(z.string().min(min).max(max))

/** The four answers every user gives before any practice; settings edits them with the same rules. */
export const personalisationSchema = z.object({
  product_area: z.enum(productAreas),
  role_title: promptSafeText(profileLimits.role.min, profileLimits.role.max),
  product_name: promptSafeText(profileLimits.productName.min, profileLimits.productName.max),
  product_summary: promptSafeText(
    profileLimits.productSummary.min,
    profileLimits.productSummary.max,
  ),
})

type PersonalisedFields = { onboarded_at: string | null } & {
  [K in keyof z.input<typeof personalisationSchema>]: string | null
}

/** Whether a profile has every answer practice needs; anyone else is sent to onboarding. */
export const isPersonalised = (profile: PersonalisedFields | null): boolean =>
  Boolean(profile?.onboarded_at) && personalisationSchema.safeParse(profile).success

export const profileSchema = personalisationSchema.extend({
  display_name: optionalText(80),
  context: optionalText(1000),
  weekly_goal: z.coerce.number().int().min(1).max(14),
})
export type ProfileInput = z.input<typeof profileSchema>

/** Onboarding asks for the four required answers and the weekly goal. */
export const onboardingSchema = profileSchema.omit({ display_name: true, context: true })

export const deleteAccountSchema = z.object({ confirm: z.literal('delete') })

export const scoreFeedbackSchema = z.object({
  attempt_id: z.uuid(),
  agrees: z.boolean(),
  note: z.string().trim().max(1000).optional(),
})
export type ScoreFeedbackInput = z.input<typeof scoreFeedbackSchema>

/** Shortest answer the coach grades (MIN_ANSWER_WORDS in the coach); shorter ones get a 422. */
export const MIN_ANSWER_WORDS = 12

// The coach's rule (count_words in services/coach/src/coach/api.py), character for character:
// split on Unicode whitespace plus the zero-width space and BOM, then count the tokens that hold a
// letter or digit. JavaScript's \s alone differs from Python's on U+FEFF, U+001C-U+001F and U+0085.
const WORD_SEPARATORS =
  /[\t\n\v\f\r \u001c-\u001f\u0085\u00a0\u1680\u2000-\u200b\u2028\u2029\u202f\u205f\u3000\ufeff]+/
const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u

/** Words as the coach counts them, so "..." is no word and "well-known" is one. */
export const countWords = (answer: string): number =>
  answer.split(WORD_SEPARATORS).filter((token) => LETTER_OR_DIGIT.test(token)).length

/** Words still missing before an answer can be graded. */
export function wordsNeeded(answer: string): number {
  return Math.max(0, MIN_ANSWER_WORDS - countWords(answer))
}

/** The answer as the coach stores and measures it: NFC, otherwise exactly as typed. */
export const answerForCoach = (answer: string) => answer.normalize('NFC')

/** Longest answer the database accepts; the coach may set a lower limit in its config. */
export const MAX_ANSWER_CHARS = 6000

/** Body of POST /api/attempts, forwarded to the coach's POST /v1/attempts. */
export const attemptRequestSchema = z
  .strictObject({
    scenario_id: z.uuid(),
    mode: z.enum(Constants.public.Enums.answer_mode),
    // Not trimmed: evidence offsets index the exact text the coach stores.
    answer: z
      .string()
      .max(MAX_ANSWER_CHARS)
      .refine((answer) => answer.trim().length > 0, 'must not be blank'),
    speech: speechMetricsSchema.optional(),
    prompt: z.string().trim().min(1).max(2000).optional(),
    parent_attempt_id: z.uuid().optional(),
    round_id: z.uuid().optional(),
  })
  // The coach requires delivery metrics on voice answers and refuses them on text answers.
  .refine(({ mode, speech }) => (mode === 'voice') === (speech !== undefined), {
    path: ['speech'],
    message: 'speech is required for voice answers and not allowed for text answers',
  })
export type AttemptRequest = z.infer<typeof attemptRequestSchema>

/** Response of the coach's GET /v1/config (`CoachConfig` in services/coach/src/coach/api.py). */
export const coachConfigSchema = z.object({
  grader_model: z.string(),
  coach_model: z.string(),
  voice_enabled: z.boolean(),
  daily_attempt_limit: z.number().int(),
  max_answer_chars: z.number().int(),
  // pydantic serialises Decimal as a JSON string, e.g. "0.0042".
  estimated_cost_usd_per_attempt: z.coerce.number().nonnegative(),
})
export type CoachConfig = z.infer<typeof coachConfigSchema>

const filterText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || undefined)
    .optional()
    .catch(undefined)

/** Scenario library filters from the URL; anything malformed is dropped rather than failing the page. */
export const scenarioFiltersSchema = z.object({
  stage: z.enum(callStages).optional().catch(undefined),
  area: z.enum(productAreas).optional().catch(undefined),
  difficulty: z.coerce.number().int().min(1).max(3).optional().catch(undefined),
  q: filterText(100),
})
export type ScenarioFilters = z.infer<typeof scenarioFiltersSchema>

/** The criteria a scenario's rubric grades, for the preview shown before answering. */
export const rubricCriteriaSchema = z
  .object({ criteria: z.array(z.object({ id: z.string(), label: z.string() })) })
  .transform(({ criteria }) => criteria.map(({ id, label }) => ({ id, label })))
  .catch([])

/** Escapes LIKE wildcards so a search for "100%" matches literally. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`)
}
