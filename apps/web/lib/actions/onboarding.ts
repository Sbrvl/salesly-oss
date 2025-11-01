'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getAuth } from '@/lib/auth'
import { pickFirstScenario } from '@/lib/onboarding'
import { onboardingSchema } from '@/lib/schemas'

export type OnboardingResult = { error: string }

/**
 * Saves the onboarding answers and opens the first scenario. The browser signs a new visitor in
 * as a guest just before calling this (so Supabase's per-IP limit and CAPTCHA see the visitor),
 * which keeps abandoned onboardings from leaving empty accounts behind.
 */
export async function completeOnboarding(formData: FormData): Promise<OnboardingResult> {
  const parsed = onboardingSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) return { error: 'Some answers look wrong. Go back and check them.' }

  const auth = await getAuth()
  if (!auth) return { error: 'Your session expired. Reload the page and try again.' }
  const { supabase } = auth

  // Only the first onboarding counts; a second tab or a replay must not reset onboarded_at.
  const { data: saved, error } = await supabase
    .from('profiles')
    .update({ ...parsed.data, onboarded_at: new Date().toISOString() })
    .eq('id', auth.userId)
    .is('onboarded_at', null)
    .select('id')
  if (error) return { error: 'Your answers could not be saved. Try again.' }
  if (saved.length === 0) redirect('/practice')

  const { data: scenarios } = await supabase
    .from('scenarios')
    .select('slug, kind, difficulty, title, topic, skill')
    .eq('kind', parsed.data.focus)
    .order('difficulty')
    .limit(100)
  const first = pickFirstScenario(scenarios ?? [], {
    focus: parsed.data.focus,
    role: parsed.data.role_title ?? '',
    context: parsed.data.context ?? '',
  })

  revalidatePath('/', 'layout')
  redirect(first ? `/practice/${first.slug}?first=1` : '/practice')
}
