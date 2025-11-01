'use client'

import { CheckIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { callStageLabels, type CallStage } from '@/lib/scenarios'
import { cn } from '@/lib/utils'

export type RailMoment = { stage: string | null; retired: boolean }

const momentLabel = ({ stage, retired }: RailMoment) =>
  retired ? 'Retired moment' : stage ? callStageLabels[stage as CallStage] : 'Retired scenario'

/**
 * The round as one call: a rail of its moments in call order, opener first, closing last, with
 * the current one marked. Labels show from the sm breakpoint; phones get "Now" and "Next". When
 * the next moment loads, focus moves to "Moment N of M" so keyboard and screen reader users know.
 */
export function RoundProgress({
  index,
  moments,
  note,
}: {
  index: number
  moments: RailMoment[]
  note: string | null
}) {
  const heading = useRef<HTMLParagraphElement>(null)
  const shown = useRef(index)
  useEffect(() => {
    if (shown.current !== index) heading.current?.focus()
    shown.current = index
  }, [index])

  const next = moments.slice(index + 1).find((m) => !m.retired)
  return (
    <nav aria-label="Round progress" className="mb-8 grid gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-micro text-muted font-mono uppercase">Random round</p>
        <p
          ref={heading}
          tabIndex={-1}
          aria-live="polite"
          className="text-fg font-display text-h3 rounded-sm tabular-nums"
        >
          Moment {index + 1} of {moments.length}
        </p>
      </div>
      <ol className="flex gap-1.5">
        {moments.map((moment, i) => {
          const state = moment.retired
            ? 'retired'
            : i < index
              ? 'done'
              : i === index
                ? 'current'
                : 'upcoming'
          return (
            <li
              key={i}
              aria-current={state === 'current' ? 'step' : undefined}
              className="grid min-w-0 flex-1 gap-1.5"
            >
              <span
                aria-hidden
                className={cn(
                  'h-1.5 rounded-full',
                  state === 'done' && 'bg-accent',
                  state === 'current' && 'bg-accent ring-accent/25 ring-2',
                  state === 'upcoming' && 'bg-border',
                  state === 'retired' && 'border-border border border-dashed',
                )}
              />
              <span className="sr-only">
                {momentLabel(moment)},{' '}
                {
                  {
                    done: 'answered',
                    current: 'now',
                    upcoming: 'to come',
                    retired: 'skipped',
                  }[state]
                }
              </span>
              <span
                aria-hidden
                className={cn(
                  'text-micro hidden items-center gap-1 truncate font-mono uppercase sm:flex',
                  state === 'current' ? 'text-fg' : 'text-muted',
                  state === 'retired' && 'line-through',
                )}
              >
                {state === 'done' && <CheckIcon className="size-3 shrink-0" />}
                <span className="truncate">{momentLabel(moment)}</span>
              </span>
            </li>
          )
        })}
      </ol>
      <p aria-hidden className="text-small text-muted sm:hidden">
        Now: <span className="text-fg">{momentLabel(moments[index]!)}</span>
        {next && <> · Next: {momentLabel(next)}</>}
      </p>
      {note && <p className="text-small text-muted">{note}</p>}
    </nav>
  )
}
