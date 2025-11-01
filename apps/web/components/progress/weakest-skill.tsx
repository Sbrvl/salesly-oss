import { TargetIcon } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

/** The one thing to practise next: the lowest-average skill, with a scenario ready to open. */
export function WeakestSkill({
  skill,
  average,
  scenarioSlug,
}: {
  skill: string
  average: number
  scenarioSlug: string | null
}) {
  return (
    <section
      aria-labelledby="weakest-heading"
      className="bg-accent-soft/50 border-accent/20 flex flex-wrap items-center justify-between gap-4 rounded-lg border p-5"
    >
      <div className="flex items-start gap-3">
        <TargetIcon
          className="text-accent-text mt-0.5 size-4 shrink-0"
          strokeWidth={1.5}
          aria-hidden
        />
        <div className="grid grid-cols-1 gap-1">
          <h2 id="weakest-heading" className="text-micro text-muted font-mono uppercase">
            Practise next
          </h2>
          <p className="text-body text-fg">
            {skill} <span className="text-muted">· your lowest average, {Math.round(average)}</span>
          </p>
        </div>
      </div>
      {scenarioSlug && (
        <Button asChild>
          <Link href={`/practice/${scenarioSlug}`}>Practice this</Link>
        </Button>
      )}
    </section>
  )
}
