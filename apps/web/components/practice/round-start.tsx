'use client'

import { ShuffleIcon } from 'lucide-react'
import Link from 'next/link'
import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import { startRound, type StartRoundState } from '@/lib/actions/rounds'
import { ROUND_SIZES, roundStartError } from '@/lib/rounds'

/**
 * Starts a random round of 3, 5 or 8 moments, ordered like one call from opener to close. With a
 * round still open, the first press only warns: starting over ends that round.
 */
export function RoundStart() {
  const [state, action, pending] = useActionState<StartRoundState, FormData>(startRound, {
    error: null,
  })
  const error = roundStartError(state)
  return (
    <section
      aria-labelledby="round-heading"
      className="border-border bg-surface grid content-start gap-3 rounded-lg border p-5"
    >
      <div className="flex items-start gap-3">
        <ShuffleIcon className="text-muted mt-0.5 size-4 shrink-0" strokeWidth={1.5} aria-hidden />
        <div className="grid gap-1">
          <h2 id="round-heading" className="text-micro text-muted font-mono uppercase">
            Random round
          </h2>
          <p className="text-small text-fg">
            Moments drawn for your product and role, in call order. Each is graded once, then you
            get a summary.
          </p>
        </div>
      </div>
      {state.openRoundId ? (
        <div role="alert" className="bg-sunken grid gap-3 rounded-md p-3">
          <p className="text-small text-fg">
            <span className="font-medium">You have a round in progress: resume or start over.</span>{' '}
            Starting over ends it; the moments you answered keep their scores in History.
          </p>
          <form action={action} className="flex flex-wrap gap-2" aria-busy={pending}>
            <input type="hidden" name="size" value={state.size} />
            <input type="hidden" name="restart" value="1" />
            <Button asChild size="sm">
              <Link href={`/practice/rounds/${state.openRoundId}`}>Resume</Link>
            </Button>
            <Button type="submit" variant="secondary" size="sm" disabled={pending}>
              Start over with {state.size} moments
            </Button>
          </form>
        </div>
      ) : (
        <form action={action} className="grid grid-cols-3 gap-2" aria-busy={pending}>
          {ROUND_SIZES.map((size) => (
            <Button
              key={size}
              type="submit"
              name="size"
              value={size}
              variant="secondary"
              size="sm"
              disabled={pending}
            >
              {size} moments
            </Button>
          ))}
        </form>
      )}
      {error && (
        <p role="alert" className="text-small text-danger">
          {error}
        </p>
      )}
    </section>
  )
}
