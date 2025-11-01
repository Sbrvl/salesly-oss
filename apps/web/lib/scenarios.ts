import type { Database } from './database.types'

export type PracticeKind = Database['public']['Enums']['scenario_kind']

export const kindLabels: Record<PracticeKind, string> = { sales: 'Sales', interview: 'Interview' }

/** Each kind's block colour, used for its chip and group marker. */
export const kindTones = { sales: 'sky', interview: 'mint' } as const satisfies Record<
  PracticeKind,
  'sky' | 'mint'
>

export const difficultyLabels: Record<number, string> = {
  1: 'Foundational',
  2: 'Intermediate',
  3: 'Advanced',
}
