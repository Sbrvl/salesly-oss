'use client'

import { useEffect, useState } from 'react'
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
  const busy = phase === 'submitting' || phase === 'streaming'
  const seconds = useElapsedSeconds(busy)
  return (
    <p
      role="status"
      aria-live="polite"
      className={busy ? 'text-small text-muted flex h-5 items-center gap-2' : 'sr-only'}
      data-busy={busy}
    >
      {busy && (
        <span
          aria-hidden
          className="bg-accent size-1.5 animate-pulse rounded-full motion-reduce:animate-none"
        />
      )}
      <span>{text}</span>
      {/* Hidden from the live region, or screen readers would hear every tick. */}
      {busy && seconds >= 5 && (
        <span aria-hidden className="font-mono tabular-nums">
          {seconds} s
        </span>
      )}
    </p>
  )
}
