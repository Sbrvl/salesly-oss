'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireUser } from '@/lib/auth'
import { profileSchema, type ProfileInput } from '@/lib/schemas'

export type ProfileFormState = {
  status: 'idle' | 'saved' | 'error'
  message?: string
  fieldErrors?: Partial<Record<keyof ProfileInput, string[]>>
  /** What was submitted, so a rejected edit stays on screen next to its message. */
  values?: Partial<Record<keyof ProfileInput, string>>
}

export async function updateProfile(
  _previous: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const { supabase, userId } = await requireUser()
  const submitted = Object.fromEntries(formData)
  const parsed = profileSchema.safeParse(submitted)
  const values = Object.fromEntries(
    Object.entries(submitted).filter(([, value]) => typeof value === 'string'),
  ) as ProfileFormState['values']
  if (!parsed.success) {
    return { status: 'error', fieldErrors: z.flattenError(parsed.error).fieldErrors, values }
  }
  const { data, error } = await supabase
    .from('profiles')
    .update(parsed.data)
    .eq('id', userId)
    .select('id')
  if (error || data.length === 0) {
    return { status: 'error', message: 'Your profile could not be saved. Try again.', values }
  }
  revalidatePath('/', 'layout')
  return { status: 'saved' }
}
