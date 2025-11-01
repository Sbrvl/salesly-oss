import { levelLabels, type Level } from '../levels'

type Graded = { id: string; label: string; level: Level }

export type CriterionDelta = {
  id: string
  label: string
  before: Level | null
  after: Level
  change: number | null
}

/** Per-criterion level changes from a parent attempt to its retry, in the retry's order. */
export function criterionDeltas(current: Graded[], parent: Graded[]): CriterionDelta[] {
  const previous = new Map(parent.map((criterion) => [criterion.id, criterion.level]))
  return current.map(({ id, label, level }) => {
    const before = previous.get(id) ?? null
    return { id, label, before, after: level, change: before === null ? null : level - before }
  })
}

export function describeDelta({ before, after }: CriterionDelta): string {
  if (before === null) return levelLabels[after]
  if (before === after) return `${levelLabels[after]}, unchanged`
  return `${levelLabels[before]} to ${levelLabels[after]}`
}
