import { callStageLabels, type CallStage } from '@/lib/scenarios'
import { cn } from '@/lib/utils'

/** Where the user is in a round: "Moment 2 of 5", with one segment per moment. */
export function RoundProgress({
  index,
  stages,
  note,
}: {
  index: number
  stages: (string | null)[]
  note: string | null
}) {
  return (
    <div className="mb-6 grid gap-2">
      <p className="text-micro text-muted font-mono uppercase">
        Random round · Moment {index + 1} of {stages.length}
      </p>
      <ol aria-hidden className="flex gap-1">
        {stages.map((stage, i) => (
          <li
            key={i}
            title={stage ? callStageLabels[stage as CallStage] : undefined}
            className={cn(
              'h-1.5 flex-1 rounded-full',
              i < index ? 'bg-accent' : i === index ? 'bg-accent/50' : 'bg-border',
            )}
          />
        ))}
      </ol>
      {note && <p className="text-small text-muted">{note}</p>}
    </div>
  )
}
