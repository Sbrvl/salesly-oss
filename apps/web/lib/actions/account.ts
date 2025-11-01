'use server'

import { redirect } from 'next/navigation'
import { requireUser } from '@/lib/auth'
import { deleteAccountSchema } from '@/lib/schemas'

export type DeleteAccountState = { error?: string }

export async function deleteAccount(
  _previous: DeleteAccountState,
  formData: FormData,
): Promise<DeleteAccountState> {
  const { supabase } = await requireUser()
  if (!deleteAccountSchema.safeParse(Object.fromEntries(formData)).success) {
    return { error: 'Type delete to confirm.' }
  }
  const { error } = await supabase.rpc('delete_my_account')
  if (error) return { error: 'Your account could not be deleted. Nothing was removed. Try again.' }
  // The user no longer exists, so only the local session cookies need clearing.
  await supabase.auth.signOut({ scope: 'local' })
  redirect('/')
}
