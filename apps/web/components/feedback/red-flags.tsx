'use client'

import { TriangleAlertIcon } from 'lucide-react'
import type { RedFlagHit } from '@/lib/feedback/events'
import { flagId } from './highlighted-answer'
import { reveal, useHighlight } from './highlight-context'

export function RedFlags({ flags }: { flags: RedFlagHit[] }) {
  const { setActive } = useHighlight()
  if (flags.length === 0) return null
  return (
    <section aria-labelledby="flags-heading" className="grid grid-cols-1 gap-2 px-3">
      <h3 id="flags-heading" className="text-micro text-muted font-mono uppercase">
        Red flags
      </h3>
      <ul className="grid grid-cols-1 gap-2">
        {flags.map((flag) => (
          <li
            key={flag.id}
            id={`criterion-${flagId(flag.id)}`}
            tabIndex={-1}
            onMouseEnter={() => setActive(flagId(flag.id))}
            onMouseLeave={() => setActive(null)}
            className="text-small text-fg flex items-start gap-2 outline-none"
          >
            <TriangleAlertIcon className="text-warning mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>
              {flag.label}
              {flag.evidence.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    reveal(
                      document.querySelector(`[data-evidence~="${CSS.escape(flagId(flag.id))}"]`),
                    )
                  }
                  className="text-accent-text ml-2 rounded-sm hover:underline"
                >
                  Show
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
