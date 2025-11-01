'use client'

import { KeyboardIcon, PanelLeftIcon, SearchIcon } from 'lucide-react'
import Link from 'next/link'
import { Pip } from '@/components/pip'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Breadcrumb } from './breadcrumb'
import { useShell } from './shell-provider'
import { ShortcutKeys } from './shortcut-keys'
import { ThemeToggle } from './theme-toggle'

export function TopBar({
  collapsed,
  onToggleSidebar,
}: {
  collapsed: boolean
  onToggleSidebar: () => void
}) {
  const { openCommandMenu, openShortcuts } = useShell()
  const sidebarLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar'
  return (
    <header className="border-border flex h-12 shrink-0 items-center gap-2 border-b px-2 md:h-11">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="max-md:hidden"
            aria-label={sidebarLabel}
            aria-expanded={!collapsed}
            onClick={onToggleSidebar}
          >
            <PanelLeftIcon aria-hidden />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{sidebarLabel}</TooltipContent>
      </Tooltip>
      <Link href="/practice" aria-label="Salesly, practice" className="rounded-md p-1 md:hidden">
        <Pip className="size-6" />
      </Link>
      <Breadcrumb />
      <div className="ml-auto flex items-center gap-1">
        <Button variant="ghost" size="sm" className="text-muted gap-2" onClick={openCommandMenu}>
          <SearchIcon aria-hidden />
          <span className="max-sm:sr-only">Search</span>
          {/* Keyboard hints only where there is a keyboard. */}
          <span className="contents max-md:hidden pointer-coarse:hidden">
            <ShortcutKeys keys={['mod', 'K']} />
          </span>
        </Button>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="max-md:hidden pointer-coarse:hidden"
              aria-label="Keyboard shortcuts"
              onClick={openShortcuts}
            >
              <KeyboardIcon aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            Keyboard shortcuts <ShortcutKeys keys={['?']} />
          </TooltipContent>
        </Tooltip>
        <ThemeToggle />
      </div>
    </header>
  )
}
