'use server'

import { requireUser } from '@/lib/auth'
import { scoreFeedbackSchema, type ScoreFeedbackInput } from '@/lib/schemas'

/** Records whether the user agrees with a score, kept as calibration data for the grader. */
export async function submitScoreFeedback(
  input: ScoreFeedbackInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase } = await requireUser()
  const parsed = scoreFeedbackSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'Invalid feedback.' }
  const { attempt_id, agrees, note = null } = parsed.data
  // user_id defaults to auth.uid() in the database; one row per evaluation, so a second vote updates it.
  let { error } = await supabase.from('evaluation_feedback').insert({ attempt_id, agrees, note })
  if (error?.code === '23505') {
    ;({ error } = await supabase
      .from('evaluation_feedback')
      .update({ agrees, note })
      .eq('attempt_id', attempt_id))
  }
  if (error) return { ok: false, error: 'Your feedback could not be saved. Try again.' }
  return { ok: true }
}
