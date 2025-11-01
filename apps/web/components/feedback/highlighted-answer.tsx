'use client'

import { useMemo, useRef } from 'react'
import type { CriterionView } from '@/lib/feedback/reducer'
import type { RedFlagHit } from '@/lib/feedback/events'
import { evidenceSpans, markRuns } from '@/lib/feedback/highlight'
import { cn } from '@/lib/utils'
import { reveal, useHighlight } from './highlight-context'

export const flagId = (id: string) => `flag:${id}`

const list = new Intl.ListFormat('en', { type: 'conjunction' })

/**
 * The submitted answer with every evidence quote marked. Each quote is a button named after the
 * criteria it backs: hover or focus lights them up, and a click, Enter or Space scrolls to one.
 */
export function HighlightedAnswer({
  answer,
  criteria,
  redFlags = [],
}: {
  answer: string
  criteria: CriterionView[]
  redFlags?: RedFlagHit[]
}) {
  const { active, setActive } = useHighlight()
  const runs = useMemo(() => {
    const items = [
      ...criteria,
      ...redFlags.map((flag) => ({ id: flagId(flag.id), evidence: flag.evidence })),
    ]
    return markRuns(answer, evidenceSpans(answer, items))
  }, [answer, criteria, redFlags])
  const labels = new Map([
    ...criteria.map((c) => [c.id, c.label] as const),
    ...redFlags.map((f) => [flagId(f.id), `Red flag: ${f.label}`] as const),
  ])

  // Repeated activation of a quote that backs several criteria steps through them in turn.
  const turns = useRef(new Map<string, number>())
  const goTo = (key: string, ids: string[]) => {
    const turn = turns.current.get(key) ?? 0
    turns.current.set(key, turn + 1)
    const id = ids[turn % ids.length]!
    setActive(id)
    reveal(document.getElementById(`criterion-${id}`))
  }

  return (
    <p className="text-body text-fg whitespace-pre-wrap">
      {runs.map(({ start, marked, parts }) => {
        if (!marked) return <span key={start}>{parts[0]!.text}</span>
        // One mark per run, so touching quotes read as one highlight with no seams or gaps.
        const ids = [...new Set(parts.flatMap((part) => part.ids))]
        const flagged = ids.some((id) => id.startsWith('flag:'))
        const text = parts.map((part) => part.text).join('')
        return (
          <mark
            key={start}
            role="button"
            tabIndex={0}
            aria-label={`Quote backing ${list.format(ids.map((id) => labels.get(id) ?? id))}: ${text}`}
            onFocus={() => setActive(ids[0]!)}
            onBlur={() => setActive(null)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return
              event.preventDefault()
              goTo(`run:${start}`, ids)
            }}
            className={cn(
              'text-fg cursor-pointer scroll-mt-20 box-decoration-clone outline-none',
              'focus-visible:outline-accent rounded-[2px] focus-visible:outline-2 focus-visible:outline-offset-2',
              flagged
                ? 'bg-warning/20 border-warning border-b-2'
                : 'bg-accent-soft border-accent/40 border-b-2',
            )}
          >
            {parts.map((part) => {
              if (part.ids.length === 0) return <span key={part.start}>{part.text}</span>
              const lit = active !== null && part.ids.includes(active)
              const partFlagged = part.ids.some((id) => id.startsWith('flag:'))
              return (
                <span
                  key={part.start}
                  data-evidence={part.ids.join(' ')}
                  // Focusable from code only, so a criterion's "Show the quote" can land here.
                  tabIndex={-1}
                  onFocus={(event) => {
                    event.stopPropagation()
                    setActive(part.ids[0]!)
                  }}
                  onMouseEnter={() => setActive(part.ids[0]!)}
                  onMouseLeave={() => setActive(null)}
                  onClick={() => goTo(`part:${part.start}`, part.ids)}
                  className={cn(
                    'scroll-mt-20 box-decoration-clone transition-colors duration-120 outline-none',
                    lit && (partFlagged ? 'bg-warning/40' : 'bg-accent/25'),
                  )}
                >
                  {part.text}
                </span>
              )
            })}
          </mark>
        )
      })}
    </p>
  )
}
