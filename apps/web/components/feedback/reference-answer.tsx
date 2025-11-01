'use client'

import { ChevronRightIcon } from 'lucide-react'
import { useState, useTransition } from 'react'
import { loadReferenceAnswer } from '@/lib/actions/attempts'
import { cn } from '@/lib/utils'

type State = { status: 'closed' | 'open'; answer?: string | null; failed?: boolean }

/**
 * "Example answer": loaded on first open, released by the database only after grading and
 * rendered there with the user's product name.
 */
export function ReferenceAnswer({ scenarioId }: { scenarioId: string }) {
  const [state, setState] = useState<State>({ status: 'closed' })
  const [pending, startTransition] = useTransition()
  const open = state.status === 'open'

  function toggle() {
    if (open) return setState({ ...state, status: 'closed' })
    if (state.answer !== undefined) return setState({ ...state, status: 'open' })
    startTransition(async () => {
      const result = await loadReferenceAnswer(scenarioId)
      setState(
        result.ok ? { status: 'open', answer: result.answer } : { status: 'open', failed: true },
      )
    })
  }

  return (
    <section className="grid grid-cols-1 gap-2 px-3">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="reference-answer"
        onClick={toggle}
        className="text-small text-fg inline-flex w-fit items-center gap-1.5 rounded-sm font-medium"
      >
        <ChevronRightIcon
          className={cn('size-4 transition-transform duration-180', open && 'rotate-90')}
          aria-hidden
        />
        {pending ? 'Loading the example answer…' : 'Example answer'}
      </button>
      {open && (
        <div id="reference-answer" className="bg-sunken animate-in fade-in-0 rounded-md p-4">
          {state.failed ? (
            <p className="text-small text-muted">It could not be loaded. Try again in a moment.</p>
          ) : state.answer ? (
            <p className="text-body text-fg whitespace-pre-wrap">{state.answer}</p>
          ) : (
            <p className="text-small text-muted">
              Available once one of your answers to this scenario has been graded.
            </p>
          )}
        </div>
      )}
    </section>
  )
}
