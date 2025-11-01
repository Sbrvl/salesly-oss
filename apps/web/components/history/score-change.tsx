import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react'

/** Score change against the previous attempt on the same scenario. */
export function ScoreChange({ delta }: { delta: number | undefined }) {
  if (delta === undefined) return <span className="text-muted">—</span>
  if (delta === 0) return <span className="text-muted font-mono">±0</span>
  const up = delta > 0
  return (
    <span className="text-fg inline-flex items-center gap-1 font-mono tabular-nums">
      {up ? (
        <ArrowUpIcon className="text-success size-3.5" aria-hidden />
      ) : (
        <ArrowDownIcon className="text-danger size-3.5" aria-hidden />
      )}
      <span className="sr-only">{up ? 'up' : 'down'}</span>
      {Math.abs(delta)}
    </span>
  )
}
