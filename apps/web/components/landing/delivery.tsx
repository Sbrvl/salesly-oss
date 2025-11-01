import { MicIcon } from 'lucide-react'
import { Reveal } from './reveal'
import { SectionHeading } from './section-heading'

// A transcribed answer as the coach sees it: filler words are counted, long pauses are timed.
const transcript: (string | { filler: string } | { pause: string })[] = [
  'So, ',
  { filler: 'um' },
  ' you set a hard cap per project',
  { pause: '1.8s' },
  ' and ',
  { filler: 'uh' },
  ' most platform teams, ',
  { filler: 'you know' },
  ', stay inside forecast',
  { pause: '2.1s' },
  ' from the first month.',
]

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
      <Reveal className="mx-auto grid max-w-6xl gap-12 px-5 py-10 sm:px-8 lg:py-14">
        <SectionHeading
          id="delivery-title"
          eyebrow="Voice"
          title="On a call, how you say it counts."
        >
          <p>
            Say your answer like you would on the phone and you also get delivery: measured from the
            recording, so the numbers are the same every time you look.
          </p>
        </SectionHeading>
        <div className="border-border bg-surface shadow-raised grid gap-8 rounded-lg border p-5 sm:p-8">
          <figure className="grid gap-3">
            <figcaption className="text-micro text-muted flex items-center gap-2 font-mono uppercase">
              <MicIcon className="size-3.5" aria-hidden />
              Transcript, 0:40
            </figcaption>
            <p className="text-small sm:text-body text-fg font-mono leading-8 sm:leading-9">
              {transcript.map((part, index) => {
                if (typeof part === 'string') return part
                if ('filler' in part) {
                  return (
                    <span key={index} className="bg-peach rounded-sm px-1 py-0.5">
                      <span className="sr-only">filler: </span>
                      {part.filler}
                    </span>
                  )
                }
                return (
                  <span
                    key={index}
                    className="text-muted mx-1 rounded-full border border-dashed border-(--input) px-2 py-0.5 text-[0.75rem] whitespace-nowrap"
                  >
                    <span className="sr-only">pause of </span>
                    {part.pause}
                  </span>
                )
              })}
            </p>
          </figure>
          <dl className="border-border grid gap-6 border-t pt-8 sm:grid-cols-3">
            {metrics.map((metric) => (
              <div key={metric.label} className="grid gap-1">
                <dt className="text-micro text-muted font-mono uppercase">{metric.label}</dt>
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
