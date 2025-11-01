/** Monday 00:00 UTC of the week containing `now`. */
// shortcut: weeks are computed in UTC, so the boundary is off by the user's offset; store a
// timezone on the profile when someone notices.
export function startOfWeek(now: Date): Date {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7))
  return start
}

export type Trend = 'up' | 'down' | 'flat'

/** Last score against the running average; a few points either way is noise, not a trend. */
export function trend(average: number | null, last: number | null, threshold = 3): Trend | null {
  if (average === null || last === null) return null
  const change = last - average
  if (change >= threshold) return 'up'
  if (change <= -threshold) return 'down'
  return 'flat'
}

type SkillRow = { kind: string; skill: string; attempts: number; average_score: number | null }

/** Lowest average wins; ties go to the skill practised least. */
export function weakestSkill<T extends SkillRow>(skills: T[]): T | null {
  const scored = skills.filter((skill) => skill.average_score !== null)
  if (scored.length === 0) return null
  return scored.reduce((weakest, skill) => {
    const a = skill.average_score ?? 0
    const b = weakest.average_score ?? 0
    return a < b || (a === b && skill.attempts < weakest.attempts) ? skill : weakest
  })
}

/** Share of the weekly goal done, 0-1, for the goal ring. */
export const goalProgress = (done: number, goal: number) =>
  goal > 0 ? Math.min(1, Math.max(0, done / goal)) : 0
