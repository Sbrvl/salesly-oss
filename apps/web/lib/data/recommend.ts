import 'server-only'
import { listAttempts } from '@/lib/data/attempts'
import { getProfile } from '@/lib/data/profile'
import { listScenarios } from '@/lib/data/scenarios'
import { recommend } from '@/lib/recommend'
import { productAreas } from '@/lib/scenarios'

/** How much history the recommendation reads: enough for levels, skills and the last week. */
const HISTORY = 200

/** The next scenario for this user, with the reason, from their profile and stored scores. */
export async function recommendNext() {
  const [profile, scenarios, history] = await Promise.all([
    getProfile(),
    listScenarios(),
    listAttempts({ limit: HISTORY }),
  ])
  const area = productAreas.find((a) => a === profile?.product_area)
  if (!profile || !area) return null
  return recommend({
    scenarios,
    area,
    role: profile.role_title ?? '',
    attempts: history.attempts.map((attempt) => ({
      id: attempt.id,
      scenario_id: attempt.scenario_id,
      skill: attempt.scenario.skill,
      difficulty: attempt.scenario.difficulty,
      score: attempt.score,
      created_at: attempt.created_at,
      retired: attempt.scenario.archived_at !== null,
    })),
    now: new Date(),
    // Changes as the user practises, so the pick moves on, but never between two page loads.
    seed: history.attempts.length,
  })
}

export type NextPick = NonNullable<Awaited<ReturnType<typeof recommendNext>>>
