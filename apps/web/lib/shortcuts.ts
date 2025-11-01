import type { AppHref } from './navigation'

export type ShortcutAction = { type: 'navigate'; href: AppHref } | { type: 'help' }

const goTo: Record<string, AppHref> = { p: '/practice', h: '/history', s: '/settings' }
const chordWindowMs = 1000

export function navShortcut(href: AppHref): string[] | null {
  const key = Object.keys(goTo).find((candidate) => goTo[candidate] === href)
  return key ? ['G', key.toUpperCase()] : null
}

/** Resolves single keys and "G then X" chords. `pendingSince` is when G was pressed, or null. */
export function resolveShortcut(
  key: string,
  pendingSince: number | null,
  now: number,
): { action: ShortcutAction | null; pendingSince: number | null } {
  const lower = key.toLowerCase()
  if (pendingSince !== null && now - pendingSince <= chordWindowMs) {
    const href = goTo[lower]
    return { action: href ? { type: 'navigate', href } : null, pendingSince: null }
  }
  if (lower === 'g') return { action: null, pendingSince: now }
  if (lower === 'n') return { action: { type: 'navigate', href: '/practice' }, pendingSince: null }
  if (key === '?') return { action: { type: 'help' }, pendingSince: null }
  return { action: null, pendingSince: null }
}

/** Single-key shortcuts must never fire while the user is typing. */
export function isTypingTarget(
  target: { tagName?: string; isContentEditable?: boolean } | null,
): boolean {
  if (!target) return false
  return (
    target.isContentEditable === true ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName ?? '')
  )
}

export const shortcutList = [
  { keys: ['mod', 'K'], label: 'Open the command menu' },
  { keys: ['G', 'P'], label: 'Go to Practice' },
  { keys: ['G', 'H'], label: 'Go to History' },
  { keys: ['G', 'S'], label: 'Go to Settings' },
  { keys: ['N'], label: 'New practice' },
  { keys: ['?'], label: 'Show keyboard shortcuts' },
] as const
