import { SparklesIcon } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import type { NextPick } from '@/lib/data/recommend'

/** The one scenario to practise next, and why it was picked. */
export function UpNext({
  pick,
  heading = 'Up next for you',
}: {
  pick: NextPick
  heading?: string
}) {
  const { scenario, reason, note } = pick
  return (
    <section
      aria-labelledby="up-next-heading"
      className="bg-accent-soft/50 border-accent/20 flex flex-wrap items-center justify-between gap-4 rounded-lg border p-5"
    >
      <div className="flex min-w-0 items-start gap-3">
        <SparklesIcon
          className="text-accent-text mt-0.5 size-4 shrink-0"
          strokeWidth={1.5}
          aria-hidden
        />
        <div className="grid min-w-0 grid-cols-1 gap-1">
          <h2 id="up-next-heading" className="text-micro text-muted font-mono uppercase">
            {heading}
          </h2>
          <p className="text-body-lg text-fg font-semibold">{scenario.title}</p>
          {scenario.buyer_persona && (
            <p className="text-small text-muted">On the line: {scenario.buyer_persona}</p>
          )}
          <p className="text-small text-muted flex flex-wrap items-center gap-1.5">
            <span>Why this one:</span>
            {reason.split(' · ').map((part) => (
              <span
                key={part}
                className="bg-surface border-border text-fg text-micro rounded-full border px-2 py-0.5"
              >
                {part}
              </span>
            ))}
          </p>
          {note && <p className="text-small text-muted">{note}</p>}
        </div>
      </div>
      <Button asChild>
        <Link href={`/practice/${scenario.slug}`}>Practise this</Link>
      </Button>
    </section>
  )
}
