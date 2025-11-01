import { ShuffleIcon } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import type { RoundListItem } from '@/lib/data/rounds'
import { formatDate } from '@/lib/format'

/** Random rounds: one in progress can be resumed, a finished one opens its summary, an abandoned one says so. */
export function RoundList({ rounds }: { rounds: RoundListItem[] }) {
  return (
    <section aria-labelledby="rounds-heading" className="mb-8 grid gap-2">
      <h2 id="rounds-heading" className="text-h3 text-fg">
        Random rounds
      </h2>
      <ul className="divide-border divide-y">
        {rounds.map((round) => {
          const done = round.done >= round.size
          const ended = !done && round.abandoned_at !== null
          return (
            <li key={round.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span className="flex items-center gap-3">
                <ShuffleIcon className="text-muted size-4" strokeWidth={1.5} aria-hidden />
                <span className="grid gap-0.5">
                  <span className="text-body text-fg">
                    {done
                      ? `Round of ${round.size}, complete`
                      : ended
                        ? `Round ended · ${round.done} of ${round.size} answered, then a new round started`
                        : `Round in progress · Moment ${round.done + 1} of ${round.size}`}
                  </span>
                  <time className="text-small text-muted" dateTime={round.created_at}>
                    Started {formatDate(round.created_at)}
                  </time>
                </span>
              </span>
              {!ended && (
                <Button asChild variant={done ? 'ghost' : 'secondary'} size="sm">
                  <Link href={`/practice/rounds/${round.id}`}>
                    {done ? 'View summary' : 'Resume'}
                  </Link>
                </Button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
