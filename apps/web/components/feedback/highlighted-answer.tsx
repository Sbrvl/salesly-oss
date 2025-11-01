'use client'

import { useMemo, useRef } from 'react'
import { LevelPill } from '@/components/score-badge'
import type { CriterionView } from '@/lib/feedback/reducer'
import type { RedFlagHit } from '@/lib/feedback/events'
import { evidenceSpans, markRuns } from '@/lib/feedback/highlight'
import { levelLabels, type Level } from '@/lib/levels'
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
  const levels = new Map(criteria.map((c) => [c.id, c.level] as const))
  // The level is named, not only tinted, so a mark never relies on colour alone.
  const labels = new Map([
    ...criteria.map((c) => [c.id, `${levelLabels[c.level]} evidence for ${c.label}`] as const),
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
    <div className="grid gap-3">
      {criteria.length > 0 && <LevelLegend />}
      <p className="text-body text-fg whitespace-pre-wrap">
        {runs.map(({ start, marked, parts }) => {
          if (!marked) return <span key={start}>{parts[0]!.text}</span>
          // One mark per run, so touching quotes read as one highlight with no seams or gaps.
          const ids = [...new Set(parts.flatMap((part) => part.ids))]
          const flagged = ids.some((id) => id.startsWith('flag:'))
          const text = parts.map((part) => part.text).join('')
          // A quote backing several criteria takes the highest level among them.
          const level = Math.max(1, ...ids.map((id) => levels.get(id) ?? 0))
          const described = list.format(ids.map((id) => labels.get(id) ?? id))
          return (
            <mark
              key={start}
              role="button"
              tabIndex={0}
              aria-label={`${described}: ${text}`}
              title={described}
              onFocus={() => setActive(ids[0]!)}
              onBlur={() => setActive(null)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return
                event.preventDefault()
                goTo(`run:${start}`, ids)
              }}
              data-level={flagged ? undefined : level}
              data-flag={flagged || undefined}
              // While a criterion is in focus, quotes that do not back it step back.
              data-dimmed={(active !== null && !ids.includes(active)) || undefined}
              className="evidence focus-visible:outline-accent cursor-pointer scroll-mt-20 outline-none focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {parts.map((part) => {
                if (part.ids.length === 0) return <span key={part.start}>{part.text}</span>
                const lit = active !== null && part.ids.includes(active)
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
                      'scroll-mt-20 box-decoration-clone transition-shadow duration-120 outline-none',
                      // Touching quotes share one mark, so the focused criterion's words get their own fill.
                      lit &&
                        'bg-[color-mix(in_oklab,var(--mark-line)_25%,var(--mark))] shadow-[inset_0_-3px_0_var(--mark-line)]',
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
    </div>
  )
}

/** What each mark tint means, shown once there is feedback to read. */
function LevelLegend() {
  return (
    <ul aria-label="Evidence levels" className="flex flex-wrap gap-1.5">
      {([0, 1, 2, 3] as Level[]).map((level) => (
        <li key={level}>
          <LevelPill level={level} />
        </li>
      ))}
    </ul>
  )
}
