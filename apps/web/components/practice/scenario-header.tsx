'use client'

import { ChevronDownIcon, PhoneIcon } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import {
  callStageLabels,
  productAreaLabels,
  type CallStage,
  type ProductArea,
} from '@/lib/scenarios'
import { cn } from '@/lib/utils'
import { DifficultyMeter } from './difficulty-meter'

export type WorkspaceScenario = {
  id: string
  slug: string
  title: string
  topic: string
  skill: string
  difficulty: number
  call_stage: string | null
  product_area: string | null
  buyer_persona: string | null
  /** Rendered with the user's product by the database, never in the browser. */
  situation: string
  prompt: string
}

/** Stage, product area and level, the labels every scenario view shares. */
export function ScenarioBadges({
  scenario,
  hideStage = false,
}: {
  scenario: Pick<WorkspaceScenario, 'call_stage' | 'product_area' | 'difficulty'>
  /** In a round the rail above already names the stage. */
  hideStage?: boolean
}) {
  return (
    <>
      {scenario.call_stage && !hideStage && (
        <Badge variant="sky">{callStageLabels[scenario.call_stage as CallStage]}</Badge>
      )}
      {scenario.product_area && (
        <Badge variant="outline">{productAreaLabels[scenario.product_area as ProductArea]}</Badge>
      )}
      <DifficultyMeter difficulty={scenario.difficulty} />
    </>
  )
}

/** The call as a full brief, collapsing to a one-line strip once the user starts answering. */
export function ScenarioHeader({
  scenario,
  compact,
  inRound = false,
}: {
  scenario: WorkspaceScenario
  compact: boolean
  inRound?: boolean
}) {
  const [expanded, setExpanded] = useState(false)
  const showBrief = !compact || expanded

  return (
    <header className={cn('grid gap-4', compact && 'border-border border-b pb-4')}>
      <div className="flex flex-wrap items-center gap-2">
        <ScenarioBadges scenario={scenario} hideStage={inRound} />
        <span className="text-small text-muted">
          <span aria-hidden>· </span>
          <span className="sr-only">Skill: </span>
          {scenario.skill}
        </span>
      </div>
      <div className="flex items-start justify-between gap-4">
        <h1
          className={cn(
            'text-fg font-display max-w-[68ch]',
            compact ? 'text-h3 font-bold' : 'text-h1',
          )}
        >
          {scenario.title}
        </h1>
        {compact && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls="scenario-brief"
            onClick={() => setExpanded(!expanded)}
            className="text-small text-muted hover:text-fg inline-flex shrink-0 items-center gap-1 rounded-sm"
          >
            {expanded ? 'Hide brief' : 'Show brief'}
            <ChevronDownIcon
              className={cn('size-4 transition-transform duration-180', expanded && 'rotate-180')}
              aria-hidden
            />
          </button>
        )}
      </div>
      {scenario.buyer_persona && <BuyerCard persona={scenario.buyer_persona} compact={compact} />}
      {showBrief && (
        <div id="scenario-brief" className="grid max-w-[68ch] grid-cols-1 gap-4">
          <section aria-labelledby="situation-heading" className="grid grid-cols-1 gap-1">
            <h2 id="situation-heading" className="text-micro text-muted font-mono uppercase">
              Before the call
            </h2>
            <p className="text-body text-fg">{scenario.situation}</p>
          </section>
        </div>
      )}
      <blockquote
        className={cn(
          'bg-sunken grid max-w-[68ch] gap-1 rounded-lg',
          compact ? 'px-4 py-3' : 'p-5',
        )}
      >
        <p className="text-micro text-muted font-mono uppercase">They just said</p>
        <p className={cn('text-fg', compact ? 'text-body' : 'text-h3')}>“{scenario.prompt}”</p>
      </blockquote>
    </header>
  )
}

/** Who picked up the phone: the one fact a rep checks before saying a word. */
export function BuyerCard({ persona, compact }: { persona: string; compact: boolean }) {
  if (compact) {
    return (
      <p className="text-small text-fg flex items-center gap-2">
        <PhoneIcon className="text-muted size-3.5 shrink-0" aria-hidden />
        <span>
          <span className="text-muted">On the line: </span>
          <span className="font-medium">{persona}</span>
        </span>
      </p>
    )
  }
  return (
    <div className="border-border bg-surface flex max-w-[68ch] items-start gap-3 rounded-lg border p-3 pr-4">
      <span
        aria-hidden
        className="bg-mint text-fg grid size-10 shrink-0 place-items-center rounded-md"
      >
        <PhoneIcon className="size-4.5" strokeWidth={1.75} />
      </span>
      <p className="grid min-w-0 gap-0.5">
        <span className="text-micro text-muted font-mono uppercase">On the line</span>
        <span className="text-body-lg text-fg font-medium text-pretty">{persona}</span>
      </p>
    </div>
  )
}

/** On a retry the line to answer is the buyer's next one rather than the scenario prompt. */
export function FollowUpPrompt({ question }: { question: string }) {
  return (
    <blockquote className="border-accent bg-accent-soft/50 grid max-w-[68ch] gap-1 rounded-r-lg border-l-2 px-4 py-3">
      <p className="text-micro text-muted font-mono uppercase">Then they said</p>
      <p className="text-body text-fg">“{question}”</p>
    </blockquote>
  )
}
