import type { Metadata } from 'next'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { RoundStart } from '@/components/practice/round-start'
import { ScenarioFilterBar } from '@/components/practice/scenario-filter-bar'
import { ScenarioGrid } from '@/components/practice/scenario-grid'
import { UpNext } from '@/components/practice/up-next'
import { recommendNext } from '@/lib/data/recommend'
import { listActiveScenarios, listScenarios } from '@/lib/data/scenarios'
import { scenarioFiltersSchema } from '@/lib/schemas'

export const metadata: Metadata = { title: 'Practice' }

export default async function PracticePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const filters = scenarioFiltersSchema.parse(await searchParams)
  const filtered = Object.values(filters).some((value) => value !== undefined)
  const [scenarios, next] = await Promise.all([
    filtered ? listScenarios(filters) : listActiveScenarios(),
    recommendNext(),
  ])

  return (
    <>
      <PageHeader
        title="Practice"
        description="Each scenario is one moment on a tech sales call: the buyer just said something, and you answer the way you would on the phone."
      />
      <div className="mb-8 grid grid-cols-1 gap-3 lg:grid-cols-[3fr_2fr]">
        {next && <UpNext pick={next} />}
        <RoundStart />
      </div>
      <ScenarioFilterBar filters={filters} />
      {scenarios.length > 0 ? (
        <ScenarioGrid scenarios={scenarios} />
      ) : (
        <EmptyState
          mood="hmm"
          title="No scenarios match"
          description="Try another call stage, product area or level, or reset the filters."
        />
      )}
    </>
  )
}
