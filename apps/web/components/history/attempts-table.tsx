import { DataTable } from '@/components/data-table'
import { ScoreBadge } from '@/components/score-badge'
import type { AttemptSummary } from '@/lib/data/attempts'
import { formatDate } from '@/lib/format'

const columns = [
  { label: 'Scenario' },
  { label: 'Mode', className: 'w-24' },
  { label: 'Score', className: 'w-40' },
  { label: 'Date', className: 'w-32 text-right' },
]

export function AttemptsTable({ attempts }: { attempts: AttemptSummary[] }) {
  return (
    <DataTable columns={columns} label="Attempts">
      {attempts.map((attempt) => (
        <tr key={attempt.id}>
          <td className="text-fg max-w-0 truncate">{attempt.scenario.title}</td>
          <td className="text-muted capitalize">{attempt.mode}</td>
          <td>
            {attempt.evaluation ? (
              <ScoreBadge score={attempt.evaluation.score} />
            ) : (
              <span className="text-muted capitalize">{attempt.status}</span>
            )}
          </td>
          <td className="text-muted text-right font-mono tabular-nums">
            <time dateTime={attempt.created_at}>{formatDate(attempt.created_at)}</time>
          </td>
        </tr>
      ))}
    </DataTable>
  )
}
