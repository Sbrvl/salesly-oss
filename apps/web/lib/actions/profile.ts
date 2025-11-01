'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireUser } from '@/lib/auth'
import { profileSchema, type ProfileInput } from '@/lib/schemas'

export type ProfileFormState = {
  status: 'idle' | 'saved' | 'error'
  message?: string
  fieldErrors?: Partial<Record<keyof ProfileInput, string[]>>
}

export async function updateProfile(
  _previous: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const { supabase, userId } = await requireUser()
  const parsed = profileSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) {
    return { status: 'error', fieldErrors: z.flattenError(parsed.error).fieldErrors }
  }
  const { data, error } = await supabase
    .from('profiles')
    .update(parsed.data)
    .eq('id', userId)
    .select('id')
  if (error || data.length === 0) {
    return { status: 'error', message: 'Your profile could not be saved. Try again.' }
  }
  revalidatePath('/', 'layout')
  return { status: 'saved' }
}
