import { Reveal } from './reveal'
import { SectionHeading } from './section-heading'

const pipeline = [
  ['The grader reads your answer', 'For each criterion it proposes a level and quotes your words.'],
  [
    'Code checks every quote',
    'A quote must appear in your answer word for word, or it is thrown out.',
  ],
  [
    'Unbacked levels drop',
    'A level with no surviving quote falls to Missing. No quote, no credit.',
  ],
  [
    'Code computes the score',
    'A weighted mean of the levels, minus red flags. The model never sees it.',
  ],
]

export function Explainable() {
  return (
    <section aria-labelledby="explainable-title" className="my-10 px-3 lg:my-14">
      <div className="bg-ink text-ink-fg mx-auto max-w-[88rem] rounded-xl">
        <Reveal className="mx-auto grid max-w-6xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:py-28">
          <SectionHeading
            id="explainable-title"
            eyebrow="Explainable by design"
            onInk
            title={
              <>
                A score you can{' '}
                <span className="swipe text-brand-fg [background-size:100%_1.05em] [background-position:0_55%]">
                  argue
                </span>{' '}
                with.
              </>
            }
          >
            <p>
              Most AI feedback hands you a number and a paragraph. Salesly shows its working: which
              words earned which level, and the arithmetic that turned levels into a score.
            </p>
            <p>If you disagree, say so on the report. Disagreements are how the rubrics improve.</p>
          </SectionHeading>
          <div className="grid min-w-0 content-start gap-6">
            <ol className="grid gap-5">
              {pipeline.map(([title, body], index) => (
                <li key={title} className="grid grid-cols-[2.5rem_1fr] gap-x-3">
                  <span className="bg-ink-raised text-small text-ink-fg grid size-8 place-items-center rounded-full font-mono">
                    {index + 1}
                  </span>
                  <span className="grid gap-0.5">
                    <span className="text-body text-ink-fg font-semibold">{title}</span>
                    <span className="text-small text-ink-muted">{body}</span>
                  </span>
                </li>
              ))}
            </ol>
            {/* Scrolls sideways on narrow screens; the fade shows there is more. */}
            <pre
              tabIndex={0}
              aria-label="Score formula"
              className="bg-ink-raised text-small text-ink-fg overflow-x-auto rounded-lg [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)] p-4 pr-10 font-mono sm:[mask-image:none] sm:pr-4"
            >
              <code>score = round(100 × Σ wᵢ·levelᵢ ÷ (3 × Σ wᵢ)) − 10 × red flags</code>
            </pre>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
