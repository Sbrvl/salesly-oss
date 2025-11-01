import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import type { ScenarioSummary } from '@/lib/data/scenarios'
import { kindLabels } from '@/lib/scenarios'
import { DifficultyMeter } from './difficulty-meter'

export function ScenarioGrid({ scenarios }: { scenarios: ScenarioSummary[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {scenarios.map((scenario) => (
        <li key={scenario.id}>
          <Link
            href={`/practice/${scenario.slug}`}
            className="border-border bg-surface hover:border-input flex h-full flex-col gap-3 rounded-lg border p-5 transition-colors duration-120"
          >
            <div className="flex items-center justify-between gap-2">
              <Badge>{kindLabels[scenario.kind]}</Badge>
              <DifficultyMeter difficulty={scenario.difficulty} />
            </div>
            <h2 className="text-h3 text-fg line-clamp-2">{scenario.title}</h2>
            <p className="text-small text-muted mt-auto truncate">
              {scenario.topic} · {scenario.skill}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  )
}
