import { ArrowDownIcon, ArrowRightIcon, ArrowUpIcon } from 'lucide-react'
import { criterionDeltas, describeDelta } from '@/lib/feedback/deltas'
import type { Level } from '@/lib/levels'

type Side = { answer: string; criteria: { id: string; label: string; level: Level }[] }

function ChangeIcon({ change }: { change: number | null }) {
  if (change === null || change === 0)
    return <ArrowRightIcon className="text-muted size-3.5" aria-hidden />
  return change > 0 ? (
    <ArrowUpIcon className="text-success size-3.5" aria-hidden />
  ) : (
    <ArrowDownIcon className="text-danger size-3.5" aria-hidden />
  )
}

/** What changed since the attempt this one retried: per-criterion levels and both answers. */
export function RetryComparison({ parent, current }: { parent: Side; current: Side }) {
  const deltas = criterionDeltas(current.criteria, parent.criteria)
  return (
    <section aria-labelledby="compare-heading" className="grid grid-cols-1 gap-3 px-3">
      <h3 id="compare-heading" className="text-micro text-muted font-mono uppercase">
        Since your last attempt
      </h3>
      <ul className="grid grid-cols-1 gap-1.5">
        {deltas.map((delta) => (
          <li key={delta.id} className="text-small flex items-center justify-between gap-3">
            <span className="text-fg truncate">{delta.label}</span>
            <span className="text-muted inline-flex shrink-0 items-center gap-1.5">
              <ChangeIcon change={delta.change} />
              {describeDelta(delta)}
            </span>
          </li>
        ))}
      </ul>
      <details className="group">
        <summary className="text-small text-accent-text w-fit cursor-pointer rounded-sm hover:underline">
          Compare both answers
        </summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {[
            ['Before', parent.answer],
            ['After', current.answer],
          ].map(([label, text]) => (
            <figure key={label} className="bg-sunken grid content-start gap-1 rounded-md p-3">
              <figcaption className="text-micro text-muted font-mono uppercase">{label}</figcaption>
              <p className="text-small text-fg whitespace-pre-wrap">{text}</p>
            </figure>
          ))}
        </div>
      </details>
    </section>
  )
}
