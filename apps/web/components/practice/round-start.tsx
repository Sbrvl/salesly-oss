'use client'

import { ShuffleIcon } from 'lucide-react'
import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import { startRound, type StartRoundState } from '@/lib/actions/rounds'
import { ROUND_SIZES } from '@/lib/rounds'

/** Starts a random round of 3, 5 or 8 moments, ordered like one call from opener to close. */
export function RoundStart() {
  const [state, action, pending] = useActionState<StartRoundState, FormData>(startRound, {
    error: null,
  })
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
      <form action={action} className="flex flex-wrap items-center gap-2" aria-busy={pending}>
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
      {state.error && (
        <p role="alert" className="text-small text-danger">
          {state.error}
        </p>
      )}
    </section>
  )
}
