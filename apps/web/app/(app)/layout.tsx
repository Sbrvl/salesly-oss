import { cookies } from 'next/headers'
import { AppShell } from '@/components/shell/app-shell'
import { requirePersonalised } from '@/lib/data/profile'
import { listActiveScenarios } from '@/lib/data/scenarios'
import { sidebarCookie } from '@/lib/navigation'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Server-side gate: no practice, history or settings until all four answers are valid.
  const [{ auth, profile }, scenarios, cookieStore] = await Promise.all([
    requirePersonalised(),
    // Scenario search in the command menu is optional; the practice page reports a real failure.
    listActiveScenarios().catch(() => []),
    cookies(),
  ])

  return (
    <AppShell
      user={{ name: profile.display_name, email: auth.email, isAnonymous: auth.isAnonymous }}
      scenarios={scenarios.map(({ slug, title }) => ({ slug, title }))}
      defaultCollapsed={cookieStore.get(sidebarCookie)?.value === '1'}
    >
      {children}
    </AppShell>
  )
}
