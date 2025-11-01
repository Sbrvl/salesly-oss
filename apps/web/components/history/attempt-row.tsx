import { ScoreBadge } from '@/components/score-badge'
import type { AttemptSummary } from '@/lib/data/attempts'
import { formatDate } from '@/lib/format'
import { kindLabels } from '@/lib/scenarios'
import { LevelSummary } from './level-summary'
import { ScoreChange } from './score-change'

const statusLabels = { pending: 'Grading', failed: 'Interrupted', evaluated: '' } as const

/** One attempt; the whole row opens the side peek, through a real button for keyboards. */
export function AttemptRow({
  attempt,
  delta,
  grouped,
  onOpen,
}: {
  attempt: AttemptSummary
  delta: number | undefined
  grouped: boolean
  onOpen: (id: string) => void
}) {
  const label = grouped ? (
    <>
      {attempt.isFirst ? 'First try' : 'Retry'}
      <span className="max-sm:hidden"> · {attempt.mode}</span>
    </>
  ) : (
    attempt.scenario.title
  )
  return (
    <tr className="hover:bg-hover relative transition-colors duration-120">
      <td
        className={
          grouped ? 'text-muted max-w-0 truncate pl-8 capitalize' : 'text-fg max-w-0 truncate'
        }
      >
        <button
          type="button"
          onClick={() => onOpen(attempt.id)}
          className="truncate text-left outline-none after:absolute after:inset-0 focus-visible:underline"
        >
          {label}
        </button>
      </td>
      <td className="text-muted max-sm:hidden">{kindLabels[attempt.scenario.kind]}</td>
      <td>
        {attempt.score !== null ? (
          <ScoreBadge score={attempt.score} />
        ) : (
          <span className="text-muted">{statusLabels[attempt.status]}</span>
        )}
      </td>
      <td className="max-md:hidden">
        <LevelSummary levels={attempt.levels} />
      </td>
      <td className="text-right">
        <ScoreChange delta={delta} />
      </td>
      <td className="text-muted text-right font-mono tabular-nums max-sm:hidden">
        <time dateTime={attempt.created_at}>{formatDate(attempt.created_at)}</time>
      </td>
    </tr>
  )
}
