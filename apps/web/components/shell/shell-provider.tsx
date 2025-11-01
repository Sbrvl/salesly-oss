'use client'

import { useRouter } from 'next/navigation'
import {
  createContext,
  use,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  useTransition,
} from 'react'
import { signOut } from '@/lib/actions/auth'
import { isTypingTarget, resolveShortcut } from '@/lib/shortcuts'
import { CommandMenu, type CommandScenario } from './command-menu'
import { ShortcutSheet } from './shortcut-sheet'
import { GuestSignOutDialog } from './sign-out-dialog'

type Shell = {
  openCommandMenu: () => void
  openShortcuts: () => void
  /** Signs out at once, or first asks a guest, whose account cannot be recovered. */
  requestSignOut: () => void
  signingOut: boolean
}

const ShellContext = createContext<Shell | null>(null)

export function useShell(): Shell {
  const shell = use(ShellContext)
  if (!shell) throw new Error('useShell must be used inside <ShellProvider>')
  return shell
}

/** Owns the command menu, the shortcut sheet, sign-out and the global keyboard shortcuts. */
export function ShellProvider({
  scenarios,
  isAnonymous,
  children,
}: {
  scenarios: CommandScenario[]
  isAnonymous: boolean
  children: React.ReactNode
}) {
  const router = useRouter()
  const [commandOpen, setCommandOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [guestSignOutOpen, setGuestSignOutOpen] = useState(false)
  const [signingOut, startSignOut] = useTransition()
  const pendingSince = useRef<number | null>(null)

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault()
      setCommandOpen((open) => !open)
      return
    }
    const target = event.target instanceof HTMLElement ? event.target : null
    if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return
    if (
      isTypingTarget(target) ||
      target?.closest('[role="dialog"], [role="menu"], [role="listbox"]')
    ) {
      return
    }
    const result = resolveShortcut(event.key, pendingSince.current, event.timeStamp)
    pendingSince.current = result.pendingSince
    if (result.action?.type === 'navigate') router.push(result.action.href)
    if (result.action?.type === 'help') setShortcutsOpen(true)
  })

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  const shell = useMemo<Shell>(
    () => ({
      openCommandMenu: () => setCommandOpen(true),
      openShortcuts: () => setShortcutsOpen(true),
      requestSignOut: () =>
        isAnonymous ? setGuestSignOutOpen(true) : startSignOut(async () => signOut()),
      signingOut,
    }),
    [isAnonymous, signingOut],
  )

  return (
    <ShellContext value={shell}>
      {children}
      <CommandMenu
        open={commandOpen}
        onOpenChange={setCommandOpen}
        scenarios={scenarios}
        onShowShortcuts={() => setShortcutsOpen(true)}
        onSignOut={shell.requestSignOut}
      />
      <ShortcutSheet open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <GuestSignOutDialog open={guestSignOutOpen} onOpenChange={setGuestSignOutOpen} />
    </ShellContext>
  )
}
