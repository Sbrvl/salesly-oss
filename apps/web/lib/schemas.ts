import { z } from 'zod'
import { Constants } from './database.types'

const practiceKinds = Constants.public.Enums.scenario_kind

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null)

export const profileSchema = z.object({
  display_name: optionalText(80),
  focus: z.enum(practiceKinds),
  role_title: optionalText(120),
  context: optionalText(1000),
  weekly_goal: z.coerce.number().int().min(1).max(14),
})
export type ProfileInput = z.input<typeof profileSchema>

/** Onboarding asks for everything in the profile except the display name. */
export const onboardingSchema = profileSchema.omit({ display_name: true }).extend({
  role_title: z.string().trim().min(2).max(120),
})

export const deleteAccountSchema = z.object({ confirm: z.literal('delete') })

export const scoreFeedbackSchema = z.object({
  attempt_id: z.uuid(),
  agrees: z.boolean(),
  note: z.string().trim().max(1000).optional(),
})
export type ScoreFeedbackInput = z.input<typeof scoreFeedbackSchema>

/** Body of POST /api/attempts, forwarded to the coach's POST /v1/attempts. */
export const attemptRequestSchema = z.strictObject({
  scenario_id: z.uuid(),
  mode: z.enum(Constants.public.Enums.answer_mode),
  answer: z.string().trim().min(1).max(4000),
  speech: z.record(z.string(), z.unknown()).optional(),
  prompt: z.string().trim().min(1).max(2000).optional(),
  parent_attempt_id: z.uuid().optional(),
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
  kind: z.enum(practiceKinds).optional().catch(undefined),
  topic: filterText(80),
  difficulty: z.coerce.number().int().min(1).max(3).optional().catch(undefined),
  q: filterText(100),
})
export type ScenarioFilters = z.infer<typeof scenarioFiltersSchema>

/** Escapes LIKE wildcards so a search for "100%" matches literally. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`)
}
