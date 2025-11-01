import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PageHeader } from '@/components/page-header'
import { DifficultyMeter } from '@/components/practice/difficulty-meter'
import { Badge } from '@/components/ui/badge'
import { getScenario } from '@/lib/data/scenarios'
import { kindLabels } from '@/lib/scenarios'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const scenario = await getScenario((await params).slug)
  return { title: scenario?.title ?? 'Scenario' }
}

export default async function ScenarioPage({ params }: Props) {
  const scenario = await getScenario((await params).slug)
  if (!scenario) notFound()

  return (
    <article className="max-w-[68ch]">
      <div className="mb-3 flex items-center gap-2">
        <Badge>{kindLabels[scenario.kind]}</Badge>
        <DifficultyMeter difficulty={scenario.difficulty} />
      </div>
      <PageHeader title={scenario.title} description={`${scenario.topic} · ${scenario.skill}`} />
      <section aria-labelledby="situation" className="mb-8">
        <h2 id="situation" className="text-micro text-muted mb-2 uppercase">
          Situation
        </h2>
        <p className="text-body text-fg">{scenario.situation}</p>
      </section>
      <section aria-labelledby="prompt" className="bg-sunken rounded-lg p-5">
        <h2 id="prompt" className="text-micro text-muted mb-2 uppercase">
          {scenario.kind === 'sales' ? 'They say' : 'They ask'}
        </h2>
        <p className="text-h3 text-fg">{scenario.prompt}</p>
      </section>
    </article>
  )
}
