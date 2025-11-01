'use client'

import { KeyboardIcon, LogOutIcon, SettingsIcon } from 'lucide-react'
import Link from 'next/link'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useShell } from './shell-provider'

export type ShellUser = { name: string | null; email: string | null; isAnonymous: boolean }

export function UserMenu({ user }: { user: ShellUser }) {
  const { openShortcuts, requestSignOut, signingOut } = useShell()
  const label = user.name ?? user.email ?? 'Guest'
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="text-small text-fg hover:bg-hover flex h-8 w-full items-center gap-2 rounded-md px-1.5 text-left">
        <span
          aria-hidden
          className="bg-accent-soft text-micro text-accent flex size-5 shrink-0 items-center justify-center rounded-full"
        >
          {label.charAt(0).toUpperCase()}
        </span>
        <span className="truncate group-data-[collapsed=true]/sidebar:sr-only max-md:sr-only">
          {label}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start">
        <DropdownMenuLabel>
          {user.isAnonymous ? 'Guest session, not saved to an email' : user.email}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings">
            <SettingsIcon aria-hidden />
            Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={openShortcuts}>
          <KeyboardIcon aria-hidden />
          Keyboard shortcuts
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={signingOut} onSelect={requestSignOut}>
          <LogOutIcon aria-hidden />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
