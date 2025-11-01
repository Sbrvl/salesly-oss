import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { AppShell } from '@/components/shell/app-shell'
import { requireUser } from '@/lib/auth'
import { getProfile } from '@/lib/data/profile'
import { listActiveScenarios } from '@/lib/data/scenarios'
import { sidebarCookie } from '@/lib/navigation'
import { isPersonalised } from '@/lib/schemas'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { email, isAnonymous } = await requireUser()
  const [profile, scenarios, cookieStore] = await Promise.all([
    getProfile(),
    // Scenario search in the command menu is optional; the practice page reports a real failure.
    listActiveScenarios().catch(() => []),
    cookies(),
  ])
  // Server-side gate: no practice, history or settings until all four answers are valid.
  if (!isPersonalised(profile)) redirect('/onboarding')

  return (
    <AppShell
      user={{ name: profile?.display_name ?? null, email, isAnonymous }}
      scenarios={scenarios.map(({ slug, title }) => ({ slug, title }))}
      defaultCollapsed={cookieStore.get(sidebarCookie)?.value === '1'}
    >
      {children}
    </AppShell>
  )
}
