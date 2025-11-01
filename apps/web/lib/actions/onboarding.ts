'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getAuth } from '@/lib/auth'
import { getProfile } from '@/lib/data/profile'
import { pickFirstScenario, stepOfField } from '@/lib/onboarding'
import { isPersonalised, onboardingSchema } from '@/lib/schemas'

/** step: the onboarding step to send the user back to, when one answer is wrong. */
export type OnboardingResult = { error: string; step?: number }

/**
 * Saves the onboarding answers and opens the first scenario. The browser signs a new visitor in
 * as a guest just before calling this (so Supabase's per-IP limit and CAPTCHA see the visitor),
 * which keeps abandoned onboardings from leaving empty accounts behind.
 */
export async function completeOnboarding(formData: FormData): Promise<OnboardingResult> {
  const parsed = onboardingSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!
    return { error: issue.message, step: stepOfField[String(issue.path[0])] }
  }

  const auth = await getAuth()
  if (!auth) return { error: 'Your session expired. Reload the page and try again.' }
  const { supabase } = auth

  // A finished profile is never overwritten here (settings edits it); a profile from before
  // personalisation was required keeps its first onboarded_at and fills in what is missing.
  const current = await getProfile()
  if (isPersonalised(current)) redirect('/practice')
  const { data: saved, error } = await supabase
    .from('profiles')
    .update({ ...parsed.data, onboarded_at: current?.onboarded_at ?? new Date().toISOString() })
    .eq('id', auth.userId)
    .select('id')
  if (error || saved.length === 0) return { error: 'Your answers could not be saved. Try again.' }

  const { data: scenarios } = await supabase
    .from('scenarios')
    .select('slug, product_area, call_stage, difficulty, title, topic, skill')
    .is('archived_at', null)
    .eq('product_area', parsed.data.product_area)
    .order('difficulty')
    .limit(100)
  const first = pickFirstScenario(scenarios ?? [], {
    area: parsed.data.product_area,
    role: parsed.data.role_title,
    productSummary: parsed.data.product_summary,
  })

  revalidatePath('/', 'layout')
  redirect(first ? `/practice/${first.slug}?first=1` : '/practice')
}
