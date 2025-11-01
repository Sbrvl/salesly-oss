'use client'

import { RotateCcwIcon } from 'lucide-react'
import Link from 'next/link'
import { HighlightedAnswer } from '@/components/feedback/highlighted-answer'
import { Button } from '@/components/ui/button'
import type { FeedbackState } from '@/lib/feedback/reducer'

/** The answer as graded, with evidence marked, and what to do next once feedback is in. */
export function SubmittedAnswer({
  ref,
  answer,
  state,
  onRetry,
  next,
}: {
  ref: React.Ref<HTMLHeadingElement>
  answer: string
  state: FeedbackState
  /** Absent in a round, where the next moment replaces both actions. */
  onRetry?: () => void
  next?: React.ReactNode
}) {
  return (
    <div className="grid grid-cols-1 gap-4">
      <h2
        ref={ref}
        tabIndex={-1}
        className="text-micro text-muted font-mono uppercase outline-none"
      >
        Your answer
      </h2>
      <div className="bg-surface border-border rounded-lg border p-5">
        <HighlightedAnswer answer={answer} criteria={state.criteria} redFlags={state.redFlags} />
      </div>
      {state.phase === 'evaluated' && next}
      {state.phase === 'evaluated' && onRetry && (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={onRetry}>
            <RotateCcwIcon aria-hidden />
            Try this scenario again
          </Button>
          <Button variant="ghost" asChild>
            <Link href="/practice">Pick another scenario</Link>
          </Button>
        </div>
      )}
    </div>
  )
}
