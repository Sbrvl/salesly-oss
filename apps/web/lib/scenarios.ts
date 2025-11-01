import type { Database } from './database.types'

export type PracticeKind = Database['public']['Enums']['scenario_kind']

export const kindLabels: Record<PracticeKind, string> = { sales: 'Sales', interview: 'Interview' }

export const difficultyLabels: Record<number, string> = {
  1: 'Foundational',
  2: 'Intermediate',
  3: 'Advanced',
}
