import { z } from 'zod'

/** Zod schemas for the coach's SSE events (services/coach, runner.py and graph.py). */

const level = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)])

export const evidenceSchema = z.object({
  quote: z.string(),
  start: z.number().int().nonnegative(),
  end: z.number().int().nonnegative(),
})
export type Evidence = z.infer<typeof evidenceSchema>

export const criterionSchema = z.object({
  id: z.string(),
  label: z.string(),
  weight: z.number(),
  level,
  evidence: z.array(evidenceSchema),
  rationale: z.string(),
  supported: z.boolean(),
})
export type CriterionResult = z.infer<typeof criterionSchema>

export const redFlagSchema = z.object({
  id: z.string(),
  label: z.string(),
  evidence: z.array(evidenceSchema),
})
export type RedFlagHit = z.infer<typeof redFlagSchema>

export const stages = [
  'retrieving',
  'grading',
  'verifying',
  'regrading',
  'scoring',
  'follow_ups',
  'coaching',
  'saving',
] as const
export type Stage = (typeof stages)[number]

/** The user-visible part of a stored evaluation; cost, tokens and the trace id are dropped. */
export const evaluationSchema = z.object({
  attempt_id: z.string(),
  score: z.number(),
  criteria: z.array(criterionSchema),
  red_flags: z.array(redFlagSchema),
  follow_ups: z.array(z.string()),
  summary: z.string(),
})
export type EvaluationView = z.infer<typeof evaluationSchema>

const criterionEvent = z.discriminatedUnion('phase', [
  z.object({
    phase: z.literal('graded'),
    id: z.string(),
    label: z.string(),
    level,
    rationale: z.string(),
  }),
  criterionSchema.extend({ phase: z.literal('verified') }),
])

export const coachEventSchema = z.discriminatedUnion('event', [
  z.object({
    event: z.literal('attempt'),
    data: z.object({ attempt_id: z.string(), scenario_id: z.string() }),
  }),
  z.object({ event: z.literal('stage'), data: z.object({ stage: z.enum(stages) }) }),
  z.object({ event: z.literal('criterion'), data: criterionEvent }),
  z.object({ event: z.literal('red_flag'), data: redFlagSchema }),
  z.object({ event: z.literal('score'), data: z.object({ score: z.number() }) }),
  z.object({ event: z.literal('follow_ups'), data: z.object({ questions: z.array(z.string()) }) }),
  z.object({ event: z.literal('summary_delta'), data: z.object({ text: z.string() }) }),
  z.object({ event: z.literal('evaluation'), data: evaluationSchema }),
  z.object({
    event: z.literal('error'),
    data: z.object({ code: z.string(), message: z.string() }),
  }),
  z.object({
    event: z.literal('done'),
    // pending only comes from a replay: the grading runs on another server or was cut off.
    data: z.object({ status: z.enum(['evaluated', 'failed', 'pending']) }),
  }),
])
export type CoachEvent = z.infer<typeof coachEventSchema>
