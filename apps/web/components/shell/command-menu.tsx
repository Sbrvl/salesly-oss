'use client'

import {
  KeyboardIcon,
  LogOutIcon,
  MonitorIcon,
  MoonIcon,
  PlayIcon,
  ShuffleIcon,
  SunIcon,
} from 'lucide-react'
import { useTheme } from 'next-themes'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import { Kbd } from '@/components/ui/kbd'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from '@/components/ui/command'
import { startRound } from '@/lib/actions/rounds'
import { appNav } from '@/lib/navigation'
import { ROUND_SIZES } from '@/lib/rounds'
import { navShortcut } from '@/lib/shortcuts'
import { navIcons } from './nav-icons'
import { ShortcutKeys } from './shortcut-keys'

export type CommandScenario = { slug: string; title: string }

const themes = [
  { value: 'light', label: 'Light theme', icon: SunIcon },
  { value: 'dark', label: 'Dark theme', icon: MoonIcon },
  { value: 'system', label: 'System theme', icon: MonitorIcon },
] as const

export function CommandMenu({
  open,
  onOpenChange,
  scenarios,
  onShowShortcuts,
  onSignOut,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  scenarios: CommandScenario[]
  onShowShortcuts: () => void
  onSignOut: () => void
}) {
  const router = useRouter()
  const { setTheme } = useTheme()
  const [search, setSearch] = useState('')

  function setOpen(next: boolean) {
    onOpenChange(next)
    if (!next) setSearch('')
  }
  function run(action: () => void) {
    setOpen(false)
    action()
  }
  async function round(size: number) {
    const form = new FormData()
    form.set('size', String(size))
    // On success the action redirects to the round; it only returns on failure.
    const { error } = await startRound({ error: null }, form)
    if (error) toast.error(error)
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      title="Command menu"
      description="Jump to a page, start a scenario or change a setting."
    >
      <CommandInput
        value={search}
        onValueChange={setSearch}
        placeholder="Search scenarios, pages and actions"
      />
      <CommandList>
        <CommandEmpty>No matches. Try fewer words.</CommandEmpty>
        {search && scenarios.length > 0 && (
          <CommandGroup heading="Start practice">
            {scenarios.map((scenario) => (
              <CommandItem
                key={scenario.slug}
                value={`scenario ${scenario.slug}`}
                keywords={[scenario.title]}
                onSelect={() => run(() => router.push(`/practice/${scenario.slug}`))}
              >
                <PlayIcon aria-hidden />
                <span className="truncate">{scenario.title}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        <CommandGroup heading="Random round">
          {ROUND_SIZES.map((size) => (
            <CommandItem
              key={size}
              value={`random round ${size} moments`}
              onSelect={() => run(() => void round(size))}
            >
              <ShuffleIcon aria-hidden />
              Random round, {size} moments
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Go to">
          {appNav.map(({ href, label }) => {
            const Icon = navIcons[href]
            const keys = navShortcut(href)
            return (
              <CommandItem
                key={href}
                value={`go ${label}`}
                onSelect={() => run(() => router.push(href))}
              >
                <Icon aria-hidden />
                {label}
                {keys && (
                  <CommandShortcut>
                    <ShortcutKeys keys={keys} />
                  </CommandShortcut>
                )}
              </CommandItem>
            )
          })}
        </CommandGroup>
        <CommandGroup heading="Preferences">
          {themes.map(({ value, label, icon: Icon }) => (
            <CommandItem key={value} value={label} onSelect={() => run(() => setTheme(value))}>
              <Icon aria-hidden />
              {label}
            </CommandItem>
          ))}
          <CommandItem value="Keyboard shortcuts" onSelect={() => run(onShowShortcuts)}>
            <KeyboardIcon aria-hidden />
            Keyboard shortcuts
            <CommandShortcut>
              <ShortcutKeys keys={['?']} />
            </CommandShortcut>
          </CommandItem>
          <CommandItem value="Sign out" onSelect={() => run(onSignOut)}>
            <LogOutIcon aria-hidden />
            Sign out
          </CommandItem>
        </CommandGroup>
      </CommandList>
      <div
        aria-hidden
        className="border-border text-small text-muted flex h-10 items-center gap-4 border-t px-4 pointer-coarse:hidden"
      >
        <span className="flex items-center gap-1.5">
          <Kbd>↵</Kbd> open
        </span>
        <span className="flex items-center gap-1.5">
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd> move
        </span>
        <span className="flex items-center gap-1.5">
          <Kbd>esc</Kbd> close
        </span>
      </div>
    </CommandDialog>
  )
}
