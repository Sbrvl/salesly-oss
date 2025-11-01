import 'server-only'
import { cache } from 'react'
import { getAccessToken, requireUser } from '@/lib/auth'
import { serverEnv } from '@/lib/env.server'
import { pendingTimeoutMs } from '@/lib/pending'
import { coachConfigSchema, type CoachConfig } from '@/lib/schemas'

export function coachUrl(path: string): URL {
  return new URL(path, serverEnv.COACH_URL)
}

/** Coach settings for display. Null when the coach is unreachable or answers with an unexpected shape. */
/** Cached per request: pages and the pending-timeout rule both read it. */
export const fetchCoachConfig = cache(async function fetchCoachConfig(
  accessToken: string | null,
): Promise<CoachConfig | null> {
  try {
    const response = await fetch(coachUrl('/v1/config'), {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    })
    if (!response.ok) return null
    const parsed = coachConfigSchema.safeParse(await response.json())
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
})

/** The coach's pending timeout in ms, from /v1/config when it reports one. */
export async function getPendingTimeoutMs(): Promise<number> {
  const auth = await requireUser()
  return pendingTimeoutMs(await fetchCoachConfig(await getAccessToken(auth)))
}
