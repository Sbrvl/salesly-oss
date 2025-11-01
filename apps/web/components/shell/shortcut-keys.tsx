'use client'

import { useSyncExternalStore } from 'react'
import { Kbd } from '@/components/ui/kbd'

const subscribe = () => () => {}

/** Renders the modifier as ⌘ on Apple devices and Ctrl elsewhere (Ctrl until hydrated). */
export function ShortcutKeys({ keys }: { keys: readonly string[] }) {
  const isMac = useSyncExternalStore(
    subscribe,
    () => /Mac|iPhone|iPad/.test(navigator.userAgent),
    () => false,
  )
  return (
    <span className="flex items-center gap-1">
      {keys.map((key) => (
        <Kbd key={key}>{key === 'mod' ? (isMac ? '⌘' : 'Ctrl') : key}</Kbd>
      ))}
    </span>
  )
}
