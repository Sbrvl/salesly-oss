import type { Metadata } from 'next'
import { PageHeader } from '@/components/page-header'
import { AccountSection } from '@/components/settings/account-section'
import { CoachSection } from '@/components/settings/coach-section'
import { ProfileForm } from '@/components/settings/profile-form'
import { SettingsSection } from '@/components/settings/settings-section'
import { getAccessToken, requireUser } from '@/lib/auth'
import { fetchCoachConfig } from '@/lib/coach'
import { getProfile } from '@/lib/data/profile'

export const metadata: Metadata = { title: 'Settings' }

export default async function SettingsPage() {
  const auth = await requireUser()
  const [profile, config] = await Promise.all([
    getProfile(),
    getAccessToken(auth).then(fetchCoachConfig),
  ])

  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" />
      <SettingsSection title="Profile" description="Used to tailor scenarios and feedback to you.">
        <ProfileForm profile={profile} />
      </SettingsSection>
      <SettingsSection title="Coach" description="The model that grades your answers.">
        <CoachSection config={config} />
      </SettingsSection>
      <SettingsSection title="Account">
        <AccountSection email={auth.email} isAnonymous={auth.isAnonymous} />
      </SettingsSection>
    </div>
  )
}
