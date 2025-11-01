import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import type { ScenarioSummary } from '@/lib/data/scenarios'
import {
  callStageDetails,
  callStageLabels,
  callStages,
  groupByCallStage,
  productAreaLabels,
  type ProductArea,
} from '@/lib/scenarios'
import { DifficultyMeter } from './difficulty-meter'

/** Scenarios grouped by call stage, in the order a call runs; the level shows above Foundational. */
export function ScenarioGrid({ scenarios }: { scenarios: ScenarioSummary[] }) {
  return (
    <div className="grid gap-10">
      {groupByCallStage(scenarios).map(({ stage, items }) => (
        <section key={stage} aria-labelledby={`stage-${stage}`} className="grid gap-4">
          <div className="grid gap-0.5">
            <h2 id={`stage-${stage}`} className="text-h3 text-fg flex items-baseline gap-2.5">
              <span className="text-muted font-mono text-[0.8125rem] font-normal tabular-nums">
                {String(callStages.indexOf(stage) + 1).padStart(2, '0')}
              </span>
              {callStageLabels[stage]}
              <span className="text-muted font-mono text-[0.8125rem] font-normal tabular-nums">
                {items.length} {items.length === 1 ? 'scenario' : 'scenarios'}
              </span>
            </h2>
            <p className="text-small text-muted">{callStageDetails[stage]}</p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((scenario) => (
              <li key={scenario.id}>
                <Link
                  href={`/practice/${scenario.slug}`}
                  className="border-border bg-surface hover:border-input flex h-full flex-col gap-2 rounded-lg border p-5 transition-colors duration-120"
                >
                  <h3 className="text-body text-fg line-clamp-2 font-semibold">{scenario.title}</h3>
                  {scenario.buyer_persona && (
                    <p className="text-small text-muted line-clamp-2">
                      <span className="sr-only">Buyer: </span>
                      {scenario.buyer_persona}
                    </p>
                  )}
                  <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
                    {scenario.product_area && (
                      <Badge variant="outline">
                        {productAreaLabels[scenario.product_area as ProductArea]}
                      </Badge>
                    )}
                    {scenario.difficulty > 1 && (
                      <DifficultyMeter difficulty={scenario.difficulty} />
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
