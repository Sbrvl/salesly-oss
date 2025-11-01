import { levelLabels, type Level } from '@/lib/levels'

// Height carries the level; the colour repeats it with the evidence-mark underline colours.
const fills = [
  'bg-lvl-missing-fg',
  'bg-lvl-developing-line',
  'bg-lvl-solid-line',
  'bg-lvl-strong-line',
] as const

/** One small bar per criterion, taller for higher levels, with the counts as its label. */
export function LevelSummary({ levels }: { levels: Level[] }) {
  if (levels.length === 0) return <span className="text-muted">—</span>
  const counts = ([3, 2, 1, 0] as const)
    .map((level) => [level, levels.filter((l) => l === level).length] as const)
    .filter(([, n]) => n > 0)
    .map(([level, n]) => `${n} ${levelLabels[level]}`)
    .join(', ')
  return (
    <span role="img" aria-label={counts} title={counts} className="inline-flex items-end gap-0.5">
      {levels.map((level, index) => (
        <span
          key={index}
          className={`w-1.5 rounded-xs ${fills[level]}`}
          style={{ height: 6 + level * 3 }}
        />
      ))}
    </span>
  )
}
