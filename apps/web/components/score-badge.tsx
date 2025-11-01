import { levelForScore, levelLabels, type Level } from '@/lib/levels'
import { cn } from '@/lib/utils'

/** Rubric level as text plus a three-step meter; the word carries the meaning, not the colour. */
export function LevelPill({ level, className }: { level: Level; className?: string }) {
  return (
    <span
      className={cn(
        'bg-sunken text-micro text-fg inline-flex h-5 items-center gap-1.5 rounded-sm px-1.5',
        className,
      )}
    >
      <span aria-hidden className="flex items-end gap-px">
        {[1, 2, 3].map((step) => (
          <span
            key={step}
            className={cn('w-0.75 rounded-full', step <= level ? 'bg-accent' : 'bg-border')}
            style={{ height: 4 + step * 2 }}
          />
        ))}
      </span>
      {levelLabels[level]}
    </span>
  )
}

/** A 0-100 score with its nearest rubric level. */
export function ScoreBadge({ score, className }: { score: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <span className="text-small text-fg font-mono font-semibold tabular-nums">
        {Math.round(score)}
      </span>
      <LevelPill level={levelForScore(score)} />
    </span>
  )
}
