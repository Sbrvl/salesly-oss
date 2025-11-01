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
    <section aria-labelledby="explainable-title" className="bg-sunken border-border border-y">
      <Reveal className="mx-auto grid max-w-6xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:py-28">
        <SectionHeading
          id="explainable-title"
          eyebrow="Explainable by design"
          title="A score you can argue with."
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
              <li key={title} className="grid grid-cols-[2rem_1fr] gap-x-3">
                <span className="border-border bg-surface text-small text-fg grid size-7 place-items-center rounded-full border font-mono">
                  {index + 1}
                </span>
                <span className="grid gap-0.5">
                  <span className="text-body text-fg font-medium">{title}</span>
                  <span className="text-small text-muted">{body}</span>
                </span>
              </li>
            ))}
          </ol>
          <pre className="border-border bg-surface text-small text-fg overflow-x-auto rounded-lg border p-4 font-mono">
            <code>score = round(100 × Σ wᵢ·levelᵢ ÷ (3 × Σ wᵢ)) − 10 × red flags</code>
          </pre>
        </div>
      </Reveal>
    </section>
  )
}
