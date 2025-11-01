'use client'

import { useEffect, useState } from 'react'
import { Pip } from '@/components/pip'
import type { Stage } from '@/lib/feedback/events'
import type { FeedbackPhase } from '@/lib/feedback/reducer'

const stageCopy: Record<Stage, string> = {
  retrieving: 'Recalling your past attempts',
  grading: 'Reading your answer',
  verifying: 'Checking quotes',
  regrading: 'Taking a second look',
  scoring: 'Scoring',
  follow_ups: 'Writing follow-ups',
  coaching: 'Writing your coaching note',
  saving: 'Saving',
}

function statusText(phase: FeedbackPhase, stage: Stage | null, score: number | null): string {
  if (phase === 'submitting') return 'Sending your answer'
  if (phase === 'streaming') return stage ? `${stageCopy[stage]}…` : 'Starting…'
  if (phase === 'waiting')
    return 'Still grading on the server. This page updates once the score is stored…'
  if (phase === 'evaluated' && score !== null) return `Feedback ready. Score ${score} out of 100.`
  return ''
}

/** Whole seconds since `running` turned true; 0 while it is false. */
function useElapsedSeconds(running: boolean): number {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    if (!running) return
    const started = Date.now()
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000)
    return () => {
      clearInterval(timer)
      setSeconds(0)
    }
  }, [running])
  return seconds
}

/** Staged progress text, announced politely to screen readers as it changes. */
export function StageStatus({
  phase,
  stage,
  score,
}: {
  phase: FeedbackPhase
  stage: Stage | null
  score: number | null
}) {
  const text = statusText(phase, stage, score)
  const busy = phase === 'submitting' || phase === 'streaming' || phase === 'waiting'
  const seconds = useElapsedSeconds(busy)
  return (
    <p
      role="status"
      aria-live="polite"
      className={
        busy
          ? 'text-small text-muted flex h-8 items-center gap-2'
          : // The row keeps its height once the grade lands, so the score does not jump up.
            phase === 'evaluated'
            ? 'h-8'
            : 'sr-only'
      }
      data-busy={busy}
    >
      {/* Pip's one place in the workspace: the wait for a grade. Never on the report itself. */}
      {busy && <Pip state="thinking" className="size-8" />}
      <span className={busy ? undefined : 'sr-only'}>{text}</span>
      {/* Hidden from the live region, or screen readers would hear every tick. */}
      {busy && seconds >= 5 && (
        <span aria-hidden className="font-mono tabular-nums">
          {seconds} s
        </span>
      )}
    </p>
  )
}
