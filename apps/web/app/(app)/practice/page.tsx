import { SearchXIcon } from 'lucide-react'
import type { Metadata } from 'next'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { ScenarioFilterBar } from '@/components/practice/scenario-filter-bar'
import { ScenarioGrid } from '@/components/practice/scenario-grid'
import { listScenarios, listTopics } from '@/lib/data/scenarios'
import { scenarioFiltersSchema } from '@/lib/schemas'

export const metadata: Metadata = { title: 'Practice' }

export default async function PracticePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const filters = scenarioFiltersSchema.parse(await searchParams)
  const [scenarios, topics] = await Promise.all([listScenarios(filters), listTopics(filters.kind)])

  return (
    <>
      <PageHeader
        title="Practice"
        description="Pick a scenario and answer it by text or voice. You will see what landed, what was missing, and a follow-up to try."
      />
      <ScenarioFilterBar filters={filters} topics={topics} />
      {scenarios.length > 0 ? (
        <ScenarioGrid scenarios={scenarios} />
      ) : (
        <EmptyState
          icon={SearchXIcon}
          title="No scenarios match"
          description="Try another topic or level, or reset the filters."
        />
      )}
    </>
  )
}
