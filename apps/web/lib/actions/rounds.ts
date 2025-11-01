'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { requireUser } from '@/lib/auth'
import { getOpenRoundId, roundStartsResetAt } from '@/lib/data/rounds'
import { ROUND_SIZES } from '@/lib/rounds'

export type StartRoundState = {
  error: string | null
  /** A round is still open: nothing was started, so the user can resume it or start over. */
  openRoundId?: string
  size?: number
  /** When the daily start limit frees a slot. */
  resetsAt?: string
}

const sizeSchema = z.coerce.number().pipe(z.union(ROUND_SIZES.map((size) => z.literal(size))))

/**
 * Starts a random round; the database picks and orders the scenarios, so they cannot be chosen.
 * Starting one ends the round in progress, so that needs restart=1 after the user was warned.
 */
export async function startRound(
  _previous: StartRoundState,
  formData: FormData,
): Promise<StartRoundState> {
  const size = sizeSchema.safeParse(formData.get('size'))
  if (!size.success) return { error: 'Pick 3, 5 or 8 moments.' }
  if (formData.get('restart') !== '1') {
    const openRoundId = await getOpenRoundId()
    if (openRoundId) return { error: null, openRoundId, size: size.data }
  }
  const { supabase } = await requireUser()
  const { data, error } = await supabase.rpc('start_round', { size: size.data })
  // The database refuses an incomplete profile (SQLSTATE 22023); onboarding fills it in.
  if (error?.code === '22023' && /profile incomplete/.test(error.message)) redirect('/onboarding')
  // SQLSTATE 53400: the rolling 24-hour limit on round starts.
  if (error?.code === '53400') {
    const resetsAt = await roundStartsResetAt()
    return {
      error: 'You have started the most rounds allowed in 24 hours.',
      ...(resetsAt ? { resetsAt } : {}),
    }
  }
  if (error || !data) return { error: 'A round could not be started. Try again.' }
  redirect(`/practice/rounds/${data.id}`)
}
