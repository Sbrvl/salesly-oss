import { CheckIcon } from 'lucide-react'
import { callStageLabels, type CallStage } from '@/lib/scenarios'
import { cn } from '@/lib/utils'

const stageLabel = (stage: string | null) =>
  stage ? callStageLabels[stage as CallStage] : 'Retired scenario'

/**
 * The round as one call: a rail of its moments in call order, opener first, closing last, with
 * the current moment marked. Labels show from the sm breakpoint; phones get "Now" and "Next".
 */
export function RoundProgress({
  index,
  stages,
  note,
}: {
  index: number
  stages: (string | null)[]
  note: string | null
}) {
  const next = stages[index + 1]
  return (
    <nav aria-label="Round progress" className="mb-8 grid gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-micro text-muted font-mono uppercase">Random round</p>
        <p className="text-fg font-display text-h3 tabular-nums">
          Moment {index + 1} of {stages.length}
        </p>
      </div>
      <ol className="flex gap-1.5">
        {stages.map((stage, i) => {
          const state = i < index ? 'done' : i === index ? 'current' : 'upcoming'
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
                  state === 'current' && 'bg-accent ring-accent/25 ring-2 ring-offset-0',
                  state === 'upcoming' && 'bg-border',
                )}
              />
              <span
                className={cn(
                  'text-micro hidden items-center gap-1 truncate font-mono uppercase sm:flex',
                  state === 'current' ? 'text-fg' : 'text-muted',
                )}
              >
                {state === 'done' && <CheckIcon className="size-3 shrink-0" aria-hidden />}
                <span className="truncate">{stageLabel(stage)}</span>
                <span className="sr-only">
                  {state === 'done' ? ', answered' : state === 'current' ? ', now' : ', to come'}
                </span>
              </span>
            </li>
          )
        })}
      </ol>
      <p className="text-small text-muted sm:hidden">
        Now: <span className="text-fg">{stageLabel(stages[index] ?? null)}</span>
        {next !== undefined && <> · Next: {stageLabel(next)}</>}
      </p>
      {note && <p className="text-small text-muted">{note}</p>}
    </nav>
  )
}
