import Link from 'next/link'
import type { ScenarioSummary } from '@/lib/data/scenarios'
import { kindLabels, kindTones, type PracticeKind } from '@/lib/scenarios'
import { cn } from '@/lib/utils'
import { DifficultyMeter } from './difficulty-meter'

const toneDots = { sky: 'bg-sky', mint: 'bg-mint' } as const

/** Scenarios grouped by kind; the level shows only when it is above Foundational. */
export function ScenarioGrid({ scenarios }: { scenarios: ScenarioSummary[] }) {
  const groups = (Object.keys(kindLabels) as PracticeKind[])
    .map((kind) => ({ kind, items: scenarios.filter((scenario) => scenario.kind === kind) }))
    .filter(({ items }) => items.length > 0)

  return (
    <div className="grid gap-10">
      {groups.map(({ kind, items }) => (
        <section key={kind} aria-labelledby={`group-${kind}`} className="grid gap-4">
          <h2 id={`group-${kind}`} className="text-h3 text-fg flex items-center gap-2.5">
            <span aria-hidden className={cn('size-3 rounded-full', toneDots[kindTones[kind]])} />
            {kindLabels[kind]}
            <span className="text-muted font-mono text-[0.8125rem] font-normal tabular-nums">
              {items.length}
            </span>
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((scenario) => (
              <li key={scenario.id}>
                <Link
                  href={`/practice/${scenario.slug}`}
                  className="border-border bg-surface hover:border-input flex h-full flex-col gap-2 rounded-lg border p-5 transition-colors duration-120"
                >
                  <h3 className="text-body text-fg line-clamp-2 font-semibold">{scenario.title}</h3>
                  <p className="text-small text-muted mt-auto truncate">
                    {scenario.topic} · {scenario.skill}
                  </p>
                  {scenario.difficulty > 1 && <DifficultyMeter difficulty={scenario.difficulty} />}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
