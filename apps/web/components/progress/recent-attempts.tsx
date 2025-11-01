import Link from 'next/link'
import { ScoreBadge } from '@/components/score-badge'
import type { AttemptSummary } from '@/lib/data/attempts'
import { formatDate } from '@/lib/format'

export function RecentAttempts({ attempts }: { attempts: AttemptSummary[] }) {
  return (
    <section aria-labelledby="recent-heading" className="grid grid-cols-1 gap-2">
      <div className="flex items-baseline justify-between">
        <h2 id="recent-heading" className="text-h3 text-fg">
          Recent attempts
        </h2>
        <Link href="/history" className="text-small text-accent-text rounded-sm hover:underline">
          All history
        </Link>
      </div>
      <ul className="divide-border divide-y">
        {attempts.map((attempt) => (
          <li key={attempt.id}>
            <Link
              href={`/history/${attempt.id}`}
              className="hover:bg-hover text-small -mx-3 flex h-10 items-center justify-between gap-4 rounded-md px-3 transition-colors duration-120"
            >
              <span className="text-fg truncate">{attempt.scenario.title}</span>
              <span className="flex shrink-0 items-center gap-4">
                {attempt.score !== null ? (
                  <ScoreBadge score={attempt.score} />
                ) : (
                  <span className="text-muted">
                    {attempt.status === 'failed' ? 'Interrupted' : 'Not scored'}
                  </span>
                )}
                <time
                  className="text-muted w-24 text-right font-mono max-sm:hidden"
                  dateTime={attempt.created_at}
                >
                  {formatDate(attempt.created_at)}
                </time>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
