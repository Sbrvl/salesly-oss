'use client'

import { CircleAlertIcon, TextQuoteIcon } from 'lucide-react'
import { LevelPill } from '@/components/score-badge'
import type { CriterionSlot, CriterionView } from '@/lib/feedback/reducer'
import { cn } from '@/lib/utils'
import { reveal, useHighlight } from './highlight-context'

function CriterionRow({ criterion }: { criterion: CriterionView }) {
  const { active, setActive } = useHighlight()
  const { id, label, level, rationale, evidence, verified, supported } = criterion
  const lit = active === id
  return (
    <li
      id={`criterion-${id}`}
      tabIndex={-1}
      onMouseEnter={() => setActive(id)}
      onMouseLeave={() => setActive(null)}
      className={cn(
        'animate-in fade-in-0 slide-in-from-bottom-1 grid scroll-mt-20 gap-1.5 rounded-md px-3 py-3 transition-colors duration-120 outline-none motion-reduce:animate-none',
        lit && 'bg-sunken',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <h4 className="text-small text-fg font-medium">{label}</h4>
        <LevelPill level={level} />
      </div>
      <p className="text-small text-muted">{rationale}</p>
      {!verified && <p className="text-small text-muted italic">Checking its quote…</p>}
      {supported === false && (
        <p className="text-small text-fg flex items-start gap-1.5">
          <CircleAlertIcon className="text-warning mt-0.5 size-3.5 shrink-0" aria-hidden />
          No quote found in your answer, so this counts as Missing.
        </p>
      )}
      {evidence.length > 0 && (
        <button
          type="button"
          onFocus={() => setActive(id)}
          onBlur={() => setActive(null)}
          onClick={() => reveal(document.querySelector(`[data-evidence~="${CSS.escape(id)}"]`))}
          className="text-small text-accent-text inline-flex w-fit items-center gap-1.5 rounded-sm hover:underline"
        >
          <TextQuoteIcon className="size-3.5" aria-hidden />
          {evidence.length === 1 ? 'Show the quote' : `Show ${evidence.length} quotes`}
        </button>
      )}
    </li>
  )
}

/** A criterion the coach has not graded yet: its name, and a quiet sign that it is being checked. */
function PendingRow({ label }: { label: string }) {
  return (
    <li className="grid gap-1.5 px-3 py-3">
      <div className="flex items-start justify-between gap-3">
        <h4 className="text-small text-muted font-medium">{label}</h4>
        <span className="text-small text-muted animate-pulse motion-reduce:animate-none">
          Checking…
        </span>
      </div>
    </li>
  )
}

/** Rubric criteria, each with its level and reasons; ungraded ones hold their place. */
export function CriterionList({ slots }: { slots: CriterionSlot[] }) {
  if (slots.length === 0) return null
  return (
    <section aria-labelledby="criteria-heading" className="grid grid-cols-1 gap-1">
      <h3 id="criteria-heading" className="text-micro text-muted px-3 font-mono uppercase">
        Criteria
      </h3>
      <ul className="divide-border -mx-0 grid divide-y">
        {slots.map(({ id, label, criterion }) =>
          criterion ? (
            <CriterionRow key={id} criterion={criterion} />
          ) : (
            <PendingRow key={id} label={label} />
          ),
        )}
      </ul>
    </section>
  )
}
