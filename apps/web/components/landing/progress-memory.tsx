import { LevelPill } from '@/components/score-badge'
import type { Level } from '@/lib/levels'
import { Reveal } from './reveal'
import { SectionHeading } from './section-heading'

const skills: { name: string; before: Level; after: Level }[] = [
  { name: 'Discovery', before: 1, after: 3 },
  { name: 'Pricing pushback', before: 2, after: 2 },
  { name: 'Backing claims', before: 1, after: 1 },
]

export function ProgressMemory() {
  return (
    <section aria-labelledby="memory-title">
      <Reveal className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-10 sm:px-8 lg:grid-cols-2 lg:py-14">
        <SectionHeading
          id="memory-title"
          eyebrow="Progress"
          title="A coach that remembers last time."
        >
          <p>
            The summary after each answer compares it with your earlier attempts, so advice builds
            on itself instead of starting over. Progress is tracked per skill, not per streak.
          </p>
        </SectionHeading>
        <div className="bg-mint rounded-xl p-3 sm:p-8">
          <div className="border-border bg-surface shadow-overlay grid gap-5 rounded-lg border p-5 sm:p-6">
            <div className="grid gap-1">
              <p className="text-micro text-muted font-mono uppercase">Coach summary</p>
              <p className="text-body text-fg">
                Last week you defended the price before asking about their usage. This time you
                asked first. Backing claims is still the gap: name one customer and a number.
              </p>
            </div>
            <table className="text-small w-full">
              <caption className="sr-only">Skill levels, last week and this week</caption>
              <thead>
                <tr className="text-micro text-muted text-left font-mono uppercase">
                  <th className="pb-2 font-medium">Skill</th>
                  <th className="pb-2 font-medium">Last week</th>
                  <th className="pb-2 font-medium">This week</th>
                </tr>
              </thead>
              <tbody>
                {skills.map((skill) => (
                  <tr key={skill.name} className="border-border border-t">
                    <td className="text-fg py-2.5 pr-3">{skill.name}</td>
                    <td className="py-2.5 pr-3">
                      <LevelPill level={skill.before} />
                    </td>
                    <td className="py-2.5">
                      <LevelPill level={skill.after} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Reveal>
    </section>
  )
}
