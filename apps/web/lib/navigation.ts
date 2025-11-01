export const appNav = [
  { href: '/practice', label: 'Practice', detail: 'Scenario' },
  { href: '/history', label: 'History', detail: 'Attempt' },
  { href: '/progress', label: 'Progress', detail: 'Skill' },
  { href: '/settings', label: 'Settings', detail: 'Settings' },
] as const

export const sidebarCookie = 'sidebar_collapsed'

export type AppHref = (typeof appNav)[number]['href']

export function isAppPath(pathname: string): boolean {
  return appNav.some(({ href }) => pathname === href || pathname.startsWith(`${href}/`))
}

const localOrigin = 'http://local.invalid'

/**
 * Only same-site paths. Control characters and backslashes are rejected outright because URL
 * parsers strip or reinterpret them (`/\t/evil.example` resolves to `//evil.example`); the rest is
 * resolved against a fixed origin and accepted only if the origin is unchanged.
 */
export function safeNextPath(value: unknown, fallback = '/practice'): string {
  if (typeof value !== 'string' || !value.startsWith('/') || /[\x00-\x1f\x7f\\]/.test(value)) {
    return fallback
  }
  try {
    const url = new URL(value, localOrigin)
    return url.origin === localOrigin ? url.pathname + url.search + url.hash : fallback
  } catch {
    return fallback
  }
}

/** CSRF guard for route handlers: a browser always sends Origin on POST. */
export function isSameOrigin(origin: string | null, host: string | null): boolean {
  if (!origin || !host) return false
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}
