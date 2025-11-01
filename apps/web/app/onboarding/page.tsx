import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { OnboardingFlow } from '@/components/onboarding/onboarding-flow'
import { getAuth } from '@/lib/auth'

export const metadata: Metadata = { title: 'Get started' }

export default async function OnboardingPage() {
  const auth = await getAuth()
  if (auth) {
    const { data } = await auth.supabase
      .from('profiles')
      .select('onboarded_at')
      .eq('id', auth.userId)
      .maybeSingle()
    if (data?.onboarded_at) redirect('/practice')
  }
  return <OnboardingFlow signedIn={Boolean(auth)} />
}
