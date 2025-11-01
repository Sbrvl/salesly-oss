import { repoUrl } from './links'
import { Reveal } from './reveal'
import { SectionHeading } from './section-heading'

const commands = [
  'git clone https://github.com/Sbrvl/salesly-oss',
  'cd salesly-oss',
  'make setup',
  'make dev',
]

const costs = [
  ['Salesly', 'Free', 'MIT licence, no paid tier'],
  ['Local models', '$0', 'Through Ollama, on your own hardware'],
  ['Your OpenRouter key', '≈ $0.01', 'per answer with the default models'],
]

export function OpenSource() {
  return (
    <section aria-labelledby="oss-title" id="open-source" className="scroll-mt-20">
      <Reveal className="mx-auto grid max-w-6xl gap-12 px-5 py-10 sm:px-8 lg:grid-cols-2 lg:py-14">
        <SectionHeading id="oss-title" eyebrow="Open source" title="Yours to run, read and change.">
          <p>
            The app, the coach and the rubrics are in one repository. Run it on your laptop, point
            the coach at any OpenAI-compatible endpoint, and keep every answer in your own database.
          </p>
          <p>
            <a href={repoUrl} className="text-accent-text underline-offset-4 hover:underline">
              Read the code on GitHub
            </a>
          </p>
        </SectionHeading>
        <div className="grid content-start gap-6">
          <div className="bg-ink text-ink-fg overflow-hidden rounded-lg">
            <p className="text-micro text-ink-muted border-ink-raised border-b px-4 py-2.5 font-mono uppercase">
              Quickstart
            </p>
            <pre className="text-small overflow-x-auto p-4 font-mono leading-6">
              <code>
                {commands.map((command) => (
                  <span key={command} className="block">
                    <span aria-hidden className="text-ink-muted select-none">
                      ${' '}
                    </span>
                    {command}
                  </span>
                ))}
              </code>
            </pre>
          </div>
          <table className="text-small w-full">
            <caption className="text-micro text-muted pb-2 text-left font-mono uppercase">
              What it costs
            </caption>
            <tbody>
              {costs.map(([item, price, note]) => (
                <tr key={item} className="border-border border-t last:border-b">
                  <th scope="row" className="text-fg py-3 pr-3 text-left font-normal">
                    {item}
                  </th>
                  <td className="text-fg py-3 pr-3 font-mono tabular-nums">{price}</td>
                  <td className="text-muted py-3">{note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Reveal>
    </section>
  )
}
