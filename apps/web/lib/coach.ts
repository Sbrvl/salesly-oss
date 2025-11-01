import 'server-only'
import { serverEnv } from '@/lib/env.server'
import { coachConfigSchema, type CoachConfig } from '@/lib/schemas'

export function coachUrl(path: string): URL {
  return new URL(path, serverEnv.COACH_URL)
}

/** Coach settings for display. Null when the coach is unreachable or answers with an unexpected shape. */
export async function fetchCoachConfig(accessToken: string | null): Promise<CoachConfig | null> {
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
}
