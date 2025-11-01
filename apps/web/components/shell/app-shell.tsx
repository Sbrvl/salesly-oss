'use client'

import { useState } from 'react'
import { TooltipProvider } from '@/components/ui/tooltip'
import { sidebarCookie } from '@/lib/navigation'
import type { CommandScenario } from './command-menu'
import { ShellProvider } from './shell-provider'
import { Sidebar, TabBar } from './sidebar'
import { TopBar } from './top-bar'
import type { ShellUser } from './user-menu'

export function AppShell({
  user,
  scenarios,
  defaultCollapsed,
  children,
}: {
  user: ShellUser
  scenarios: CommandScenario[]
  defaultCollapsed: boolean
  children: React.ReactNode
}) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed)

  function toggleSidebar() {
    const next = !collapsed
    setCollapsed(next)
    // A cookie, not localStorage, so the server renders the right width on the next visit.
    document.cookie = `${sidebarCookie}=${next ? 1 : 0}; path=/; max-age=31536000; samesite=lax`
  }

  return (
    <TooltipProvider delayDuration={400}>
      <ShellProvider scenarios={scenarios} isAnonymous={user.isAnonymous}>
        <a
          href="#main"
          className="bg-surface text-small shadow-overlay sr-only z-50 rounded-md px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          Skip to content
        </a>
        <div className="bg-bg flex h-dvh">
          <Sidebar user={user} collapsed={collapsed} />
          <div className="bg-surface md:border-border md:shadow-raised flex min-w-0 flex-1 flex-col overflow-hidden md:my-2 md:mr-2 md:rounded-lg md:border">
            <TopBar collapsed={collapsed} onToggleSidebar={toggleSidebar} />
            <main
              id="main"
              tabIndex={-1}
              className="flex-1 [scrollbar-gutter:stable] overflow-y-auto outline-none"
            >
              <div className="mx-auto w-full max-w-6xl px-5 pt-6 pb-24 md:px-8 md:py-10">
                {children}
              </div>
            </main>
          </div>
        </div>
        <TabBar />
      </ShellProvider>
    </TooltipProvider>
  )
}
