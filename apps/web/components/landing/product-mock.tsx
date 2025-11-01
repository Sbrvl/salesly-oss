'use client'

import { useState } from 'react'
import { LevelPill } from '@/components/score-badge'
import type { Level } from '@/lib/levels'
import { cn } from '@/lib/utils'

type Criterion = { id: string; name: string; level: Level; note: string }

const criteria: Criterion[] = [
  { id: 'ack', name: 'Acknowledges the concern', level: 3, note: 'Names the cost of switching.' },
  { id: 'discover', name: 'Finds the real need', level: 3, note: 'Asks about their process.' },
  { id: 'proof', name: 'Backs the claim', level: 1, note: 'No customer or source named.' },
]

// The answer as plain text and quoted spans; each quote is evidence for one criterion.
const answer: (string | [string, string])[] = [
  'That makes sense, ',
  ['switching tools is a real cost and nobody wants to retrain a front desk', 'ack'],
  '. Can I ask ',
  ['how your team handles no-shows today', 'discover'],
  '? Clinics like yours ',
  ['usually cut no-shows by about a fifth', 'proof'],
  ' with automatic reminders. Worth 15 minutes to see if that holds for you?',
]

const numberOf = (id: string) => criteria.findIndex((criterion) => criterion.id === id) + 1

/**
 * A static feedback report. Hovering or tapping a quote or a criterion highlights its pair; the
 * small matching numbers link them without relying on colour. Nothing here takes keyboard focus:
 * it is an illustration, and the figcaption describes it.
 */
export function ProductMock() {
  const [active, setActive] = useState<string | null>(null)
  const bind = (id: string) => ({
    onMouseEnter: () => setActive(id),
    onMouseLeave: () => setActive(null),
    'data-active': active === id || undefined,
  })

  return (
    <figure className="border-border bg-surface shadow-overlay overflow-hidden rounded-xl border text-left">
      <div className="border-border bg-sunken flex items-center justify-between gap-3 border-b px-4 py-2.5 sm:px-5">
        <span className="text-micro text-muted truncate uppercase">Sales · Objection · Easy</span>
        <span className="text-small text-muted hidden sm:inline">Attempt 2</span>
      </div>
      <div className="grid md:grid-cols-[1.35fr_1fr]">
        <div className="border-border grid content-start gap-4 p-5 sm:p-6 md:border-r">
          <p className="text-small text-muted">
            They say:{' '}
            <span className="text-fg">“We already use another tool and it works fine.”</span>
          </p>
          <p className="text-body text-fg leading-7">
            {answer.map((part) =>
              typeof part === 'string' ? (
                part
              ) : (
                <mark
                  key={part[1]}
                  {...bind(part[1])}
                  className="bg-accent-soft text-fg decoration-accent/50 data-active:bg-accent data-active:text-accent-fg cursor-default rounded-[3px] px-0.5 underline decoration-1 underline-offset-4 transition-colors duration-180"
                >
                  {part[0]}
                  <sup className="text-muted ml-0.5 font-mono text-[0.6875rem]">
                    {numberOf(part[1])}
                  </sup>
                </mark>
              ),
            )}
          </p>
          <div className="border-border bg-bg rounded-lg border p-3">
            <p className="text-micro text-muted uppercase">Try next</p>
            <p className="text-small text-fg mt-1">
              Which clinic saw that drop, and over what period?
            </p>
          </div>
        </div>
        <div className="grid content-start gap-1 p-3 sm:p-4">
          <div className="flex items-baseline justify-between px-2 pt-1 pb-3">
            <span className="text-small text-muted">Score</span>
            <span className="text-fg font-mono text-[2rem] leading-none font-medium tabular-nums">
              78
            </span>
          </div>
          <ul className="grid gap-1" aria-label="Criteria">
            {criteria.map((criterion, index) => (
              <li
                key={criterion.id}
                {...bind(criterion.id)}
                className={cn(
                  'data-active:bg-accent-soft grid gap-1 rounded-md px-2 py-2 transition-colors duration-180',
                )}
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="text-small text-fg flex items-baseline gap-2 font-medium">
                    <span className="text-muted font-mono text-[0.6875rem]">{index + 1}</span>
                    {criterion.name}
                  </span>
                  <LevelPill level={criterion.level} />
                </span>
                <span className="text-small text-muted">{criterion.note}</span>
              </li>
            ))}
          </ul>
          <p className="text-micro text-muted px-2 pt-3 tracking-normal normal-case">
            Score computed from the three levels, equal weights.
          </p>
        </div>
      </div>
      <figcaption className="sr-only">
        An example report: an answer with three quotes, numbered 1 to 3. Each number matches the
        criterion the quote earned a level for.
      </figcaption>
    </figure>
  )
}
