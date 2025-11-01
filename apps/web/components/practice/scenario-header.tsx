'use client'

import { ChevronDownIcon } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { kindLabels, kindTones, type PracticeKind } from '@/lib/scenarios'
import { cn } from '@/lib/utils'
import { DifficultyMeter } from './difficulty-meter'

export type WorkspaceScenario = {
  id: string
  slug: string
  kind: PracticeKind
  title: string
  topic: string
  skill: string
  difficulty: number
  situation: string
  prompt: string
}

const speakerLabel = (kind: PracticeKind) =>
  kind === 'sales' ? 'The buyer says' : 'The interviewer asks'

/** The scenario as a full brief, collapsing to a one-line strip once the user starts answering. */
export function ScenarioHeader({
  scenario,
  compact,
}: {
  scenario: WorkspaceScenario
  compact: boolean
}) {
  const [expanded, setExpanded] = useState(false)
  const showBrief = !compact || expanded

  return (
    <header className={cn('grid gap-4', compact && 'border-border border-b pb-4')}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={kindTones[scenario.kind]}>{kindLabels[scenario.kind]}</Badge>
        <span className="text-small text-muted">
          {scenario.topic} · {scenario.skill}
        </span>
        <DifficultyMeter difficulty={scenario.difficulty} />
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
      {showBrief && (
        <div id="scenario-brief" className="grid max-w-[68ch] grid-cols-1 gap-4">
          <section aria-labelledby="situation-heading" className="grid grid-cols-1 gap-1">
            <h2 id="situation-heading" className="text-micro text-muted font-mono uppercase">
              Situation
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
        <p className="text-micro text-muted font-mono uppercase">{speakerLabel(scenario.kind)}</p>
        <p className={cn('text-fg', compact ? 'text-body' : 'text-h3')}>“{scenario.prompt}”</p>
      </blockquote>
    </header>
  )
}

/** On a retry the question is a follow-up rather than the scenario prompt. */
export function FollowUpPrompt({ question, kind }: { question: string; kind: PracticeKind }) {
  return (
    <blockquote className="border-accent bg-accent-soft/50 grid max-w-[68ch] gap-1 rounded-r-lg border-l-2 px-4 py-3">
      <p className="text-micro text-muted font-mono uppercase">
        Follow-up · {kind === 'sales' ? 'the buyer pushes back' : 'the interviewer digs in'}
      </p>
      <p className="text-body text-fg">“{question}”</p>
    </blockquote>
  )
}
