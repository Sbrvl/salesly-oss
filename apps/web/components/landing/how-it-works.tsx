import { Reveal } from './reveal'
import { SectionHeading } from './section-heading'

const steps = [
  {
    title: 'Pick a scenario',
    body: 'A buyer pushing back on price, or an interviewer asking about a failure. Start with an easy one.',
  },
  {
    title: 'Answer in writing or out loud',
    body: 'Type it, or speak it and also get your pace, filler words and long pauses.',
  },
  {
    title: 'Read the evidence',
    body: 'Each criterion gets a level and the quotes that earned it, then a follow-up question to try again.',
  },
]

export function HowItWorks() {
  return (
    <section aria-labelledby="how-title" id="how-it-works" className="scroll-mt-14">
      <Reveal className="mx-auto grid max-w-6xl gap-12 px-5 py-20 sm:px-8 lg:py-28">
        <SectionHeading
          id="how-title"
          eyebrow="How it works"
          title="One answer, about five minutes."
        />
        <ol className="border-border bg-border grid gap-px overflow-hidden rounded-xl border md:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.title} className="bg-surface grid content-start gap-3 p-6 sm:p-8">
              <span className="text-small text-accent font-mono">0{index + 1}</span>
              <h3 className="text-h3 text-fg">{step.title}</h3>
              <p className="text-small text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </Reveal>
    </section>
  )
}
