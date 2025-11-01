import { z } from 'zod'

/** Delivery metrics from the coach's POST /v1/transcriptions (services/coach speech.py). */
export const speechMetricsSchema = z.object({
  word_count: z.number(),
  speaking_seconds: z.number(),
  words_per_minute: z.number(),
  filler_count: z.number(),
  fillers_per_100_words: z.number(),
  fillers: z.record(z.string(), z.number()),
  long_pauses: z.array(z.object({ start: z.number(), end: z.number(), seconds: z.number() })),
  longest_monologue_seconds: z.number(),
})
export type SpeechMetrics = z.infer<typeof speechMetricsSchema>

export const transcriptionSchema = z.object({
  transcript: z.string(),
  duration_seconds: z.number(),
  metrics: speechMetricsSchema,
})
export type Transcription = z.infer<typeof transcriptionSchema>

/** Typical conversational pace; outside it, listeners strain or drift. */
export function paceNote(wordsPerMinute: number): string {
  if (wordsPerMinute === 0) return 'No speech detected'
  if (wordsPerMinute < 110) return 'Slow; tighten pauses'
  if (wordsPerMinute > 170) return 'Fast; slow down at key points'
  return 'Comfortable pace'
}
