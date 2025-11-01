import { levelForScore, levelLabels, type Level } from '@/lib/levels'
import { cn } from '@/lib/utils'

/** Level colours, shared with evidence marks (.evidence in globals.css). */
const levelTones = [
  'bg-lvl-missing text-lvl-missing-fg',
  'bg-lvl-developing text-lvl-developing-fg',
  'bg-lvl-solid text-lvl-solid-fg',
  'bg-lvl-strong text-lvl-strong-fg',
] as const

/** Rubric level as text plus a three-step meter; the word carries the meaning, not the colour. */
export function LevelPill({ level, className }: { level: Level; className?: string }) {
  return (
    <span
      className={cn(
        'text-micro inline-flex h-5 items-center gap-1.5 rounded-full px-2 tracking-normal whitespace-nowrap',
        levelTones[level],
        className,
      )}
    >
      <span aria-hidden className="flex items-end gap-px">
        {[1, 2, 3].map((step) => (
          <span
            key={step}
            className={cn('w-0.75 rounded-full bg-current', step > level && 'opacity-25')}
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
