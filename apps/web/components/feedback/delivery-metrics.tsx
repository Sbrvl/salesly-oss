import { paceNote, type SpeechMetrics } from '@/lib/speech'

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="grid grid-cols-1 gap-0.5">
      <dt className="text-micro text-muted font-mono uppercase">{label}</dt>
      <dd className="text-h3 text-fg font-mono tabular-nums">{value}</dd>
      <dd className="text-small text-muted">{note}</dd>
    </div>
  )
}

/** How the answer sounded. Reported next to the feedback and never part of the score. */
export function DeliveryMetrics({ metrics }: { metrics: SpeechMetrics }) {
  const topFillers = Object.entries(metrics.fillers)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([word, count]) => `“${word}” ×${count}`)
    .join(', ')
  return (
    <section aria-labelledby="delivery-heading" className="grid grid-cols-1 gap-3 px-3">
      <h3 id="delivery-heading" className="text-micro text-muted font-mono uppercase">
        Delivery <span className="tracking-normal normal-case">· not part of the score</span>
      </h3>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Metric
          label="Pace"
          value={`${Math.round(metrics.words_per_minute)} wpm`}
          note={paceNote(metrics.words_per_minute)}
        />
        <Metric
          label="Fillers"
          value={`${metrics.fillers_per_100_words}/100`}
          note={topFillers || 'None heard'}
        />
        <Metric
          label="Long pauses"
          value={String(metrics.long_pauses.length)}
          note={`Longest run ${Math.round(metrics.longest_monologue_seconds)}s`}
        />
      </dl>
    </section>
  )
}
