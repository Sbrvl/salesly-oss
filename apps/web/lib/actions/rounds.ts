'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { requireUser } from '@/lib/auth'
import { ROUND_SIZES } from '@/lib/rounds'

export type StartRoundState = { error: string | null }

const sizeSchema = z.coerce.number().pipe(z.union(ROUND_SIZES.map((size) => z.literal(size))))

/** Starts a random round; the database picks and orders the scenarios, so they cannot be chosen. */
export async function startRound(_previous: StartRoundState, formData: FormData) {
  const size = sizeSchema.safeParse(formData.get('size'))
  if (!size.success) return { error: 'Pick 3, 5 or 8 moments.' }
  const { supabase } = await requireUser()
  const { data, error } = await supabase.rpc('start_round', { size: size.data })
  // The database refuses an incomplete profile (SQLSTATE 22023); onboarding fills it in.
  if (error?.code === '22023' && /profile incomplete/.test(error.message)) redirect('/onboarding')
  if (error || !data) return { error: 'A round could not be started. Try again.' }
  redirect(`/practice/rounds/${data.id}`)
}
