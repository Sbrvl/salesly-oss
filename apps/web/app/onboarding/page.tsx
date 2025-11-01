import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { OnboardingFlow } from '@/components/onboarding/onboarding-flow'
import { getAuth } from '@/lib/auth'
import { getProfile } from '@/lib/data/profile'
import { isPersonalised } from '@/lib/schemas'

export const metadata: Metadata = { title: 'Get started' }

export default async function OnboardingPage() {
  const auth = await getAuth()
  if (auth && isPersonalised(await getProfile())) redirect('/practice')
  return <OnboardingFlow signedIn={Boolean(auth)} />
}
