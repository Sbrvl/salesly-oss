import { Reveal } from './reveal'
import { SectionHeading } from './section-heading'

// Speech and silence in a 40 second answer; the long gaps are the pauses that get flagged.
const timeline = [9, 1, 14, 4, 11, 1, 7, 5, 13, 1, 10]

const metrics = [
  { label: 'Pace', value: '148', unit: 'words a minute', body: 'From the timing of each word.' },
  {
    label: 'Fillers',
    value: '3',
    unit: 'um, uh, you know',
    body: 'Counted and listed, not guessed.',
  },
  {
    label: 'Long pauses',
    value: '2',
    unit: 'over 1.5 seconds',
    body: 'Marked where they happened.',
  },
]

export function Delivery() {
  return (
    <section aria-labelledby="delivery-title">
      <Reveal className="mx-auto grid max-w-6xl gap-12 px-5 py-20 sm:px-8 lg:py-28">
        <SectionHeading id="delivery-title" eyebrow="Voice" title="How you said it, not only what.">
          <p>
            Answer out loud and you also get delivery: measured from the recording, so the numbers
            are the same every time you look.
          </p>
        </SectionHeading>
        <div className="border-border bg-surface shadow-raised grid gap-8 rounded-xl border p-5 sm:p-8">
          <div aria-hidden className="flex h-10 items-center gap-1">
            {timeline.map((width, index) =>
              index % 2 === 0 ? (
                <span
                  key={index}
                  className="bg-fg/15 h-6 rounded-full"
                  style={{ flexGrow: width }}
                />
              ) : (
                <span
                  key={index}
                  className={
                    width >= 4
                      ? 'border-accent/60 bg-accent-soft h-6 rounded-full border border-dashed'
                      : 'h-6'
                  }
                  style={{ flexGrow: width }}
                />
              ),
            )}
          </div>
          <dl className="grid gap-6 sm:grid-cols-3">
            {metrics.map((metric) => (
              <div key={metric.label} className="grid gap-1">
                <dt className="text-micro text-muted uppercase">{metric.label}</dt>
                <dd className="flex items-baseline gap-2">
                  <span className="text-h1 text-fg font-mono tabular-nums">{metric.value}</span>
                  <span className="text-small text-muted">{metric.unit}</span>
                </dd>
                <dd className="text-small text-muted">{metric.body}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Reveal>
    </section>
  )
}
