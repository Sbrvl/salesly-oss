import { cn } from '@/lib/utils'
import { Reveal } from './reveal'
import { SectionHeading } from './section-heading'

const steps = [
  {
    title: 'Pick a scenario',
    body: 'A buyer pushing back on price, or an interviewer asking about a failure. Start with an easy one.',
    tone: 'bg-mint',
  },
  {
    title: 'Answer in writing or out loud',
    body: 'Type it, or speak it and also get your pace, filler words and long pauses.',
    tone: 'bg-sky',
  },
  {
    title: 'Read the evidence',
    body: 'Each criterion gets a level and the quotes that earned it, then a follow-up question to try again.',
    tone: 'bg-peach',
  },
]

export function HowItWorks() {
  return (
    <section aria-labelledby="how-title" id="how-it-works" className="scroll-mt-20">
      <Reveal className="mx-auto grid max-w-6xl gap-12 px-5 py-10 sm:px-8 lg:py-14">
        <SectionHeading
          id="how-title"
          eyebrow="How it works"
          title="One answer, about five minutes."
        />
        <ol className="grid gap-4 md:grid-cols-3">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className={cn('grid content-start gap-3 rounded-xl p-7 sm:p-8', step.tone)}
            >
              <span className="text-fg font-mono text-[2.5rem] leading-none font-medium tabular-nums">
                0{index + 1}
              </span>
              <h3 className="text-h2 text-fg mt-6">{step.title}</h3>
              <p className="text-body text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </Reveal>
    </section>
  )
}
