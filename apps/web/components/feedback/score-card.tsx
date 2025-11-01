'use client'

import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react'
import { LevelPill } from '@/components/score-badge'
import { useCountUp } from '@/hooks/use-count-up'
import { levelForScore } from '@/lib/levels'

/** The overall score, revealed last with a calm count-up; space is reserved so nothing jumps. */
export function ScoreCard({
  score,
  previous,
  criteriaCount,
  animate = true,
}: {
  score: number | null
  previous?: number | null
  criteriaCount: number
  animate?: boolean
}) {
  const counted = useCountUp(animate ? score : null)
  const shown = animate ? counted : score
  const delta = score !== null && previous != null ? score - previous : null

  return (
    <div className="bg-surface border-border flex min-h-24 items-center gap-4 rounded-lg border p-5">
      {score === null ? (
        <p className="text-small text-muted">
          Your score appears once every criterion has been checked against your answer.
        </p>
      ) : (
        <>
          <p className="flex items-baseline gap-1">
            <span className="text-fg font-display text-[3.5rem] leading-none font-extrabold tracking-[-0.03em] tabular-nums">
              {shown ?? 0}
            </span>
            <span className="text-small text-muted font-mono">/100</span>
          </p>
          <div className="grid grid-cols-1 gap-1.5">
            <LevelPill level={levelForScore(score)} className="justify-self-start" />
            <span className="text-small text-muted">
              Weighted from {criteriaCount} {criteriaCount === 1 ? 'criterion' : 'criteria'}, minus
              any red flags
            </span>
            {delta !== null && (
              <span className="text-small text-muted inline-flex items-center gap-1">
                {delta > 0 ? (
                  <ArrowUpIcon className="text-success size-3.5" aria-hidden />
                ) : delta < 0 ? (
                  <ArrowDownIcon className="text-danger size-3.5" aria-hidden />
                ) : null}
                {delta === 0
                  ? 'Same as last time'
                  : `${delta > 0 ? '+' : ''}${delta} vs last attempt`}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  )
}
