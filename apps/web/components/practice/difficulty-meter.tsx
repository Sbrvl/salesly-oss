import { difficultyLabels } from '@/lib/scenarios'
import { cn } from '@/lib/utils'

/** Signal-bar meter with its label, so the level never depends on the bars alone. */
export function DifficultyMeter({ difficulty }: { difficulty: number }) {
  return (
    <span className="text-small text-muted inline-flex items-center gap-1.5">
      <span aria-hidden className="flex items-end gap-0.5">
        {[1, 2, 3].map((step) => (
          <span
            key={step}
            className={cn('w-1 rounded-full', step <= difficulty ? 'bg-fg' : 'bg-border')}
            style={{ height: 4 + step * 3 }}
          />
        ))}
      </span>
      {difficultyLabels[difficulty]}
    </span>
  )
}
