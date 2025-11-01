'use client'

import { useState, useTransition } from 'react'
import { DataTable } from '@/components/data-table'
import { Badge } from '@/components/ui/badge'
import type { AttemptSummary } from '@/lib/data/attempts'
import { Button } from '@/components/ui/button'
import { loadOlderAttempts } from '@/lib/actions/attempts'
import { appendPage, groupByScenario, type HistoryCursor } from '@/lib/history'
import { RETIRED_LABEL, stageLabelOf } from '@/lib/scenarios'
import { AttemptPeek } from './attempt-peek'
import { AttemptRow } from './attempt-row'
import { HistoryToolbar, type Grouping } from './history-toolbar'

const stageColumn = { label: 'Stage', className: 'w-28 max-sm:hidden' }
const otherColumns = [
  { label: 'Score', className: 'w-40' },
  { label: 'Levels', className: 'w-28 max-md:hidden' },
  { label: 'Change', className: 'w-20 text-right' },
  { label: 'Date', className: 'w-32 text-right max-sm:hidden' },
]
// Grouped, the stage is in each group's header, so the column would only repeat it.
const columnsFor = (grouping: Grouping) => [
  { label: 'Scenario' },
  ...(grouping === 'flat' ? [stageColumn] : []),
  ...otherColumns,
]

/** Notion-like attempt table: grouped by scenario by default, with a side peek. */
export function HistoryView({
  initial,
  next: firstCursor,
}: {
  initial: AttemptSummary[]
  next: HistoryCursor | null
}) {
  const [attempts, setAttempts] = useState(initial)
  const [next, setNext] = useState(firstCursor)
  const [loadFailed, setLoadFailed] = useState(false)
  const [loading, startLoading] = useTransition()
  const [grouping, setGrouping] = useState<Grouping>('scenario')
  const [peekId, setPeekId] = useState<string | null>(null)

  function loadOlder() {
    if (!next) return
    startLoading(async () => {
      const page = await loadOlderAttempts(next)
      setLoadFailed(!page.ok)
      if (!page.ok) return
      setAttempts((shown) => appendPage(shown, page.attempts))
      setNext(page.next)
    })
  }
  const row = (attempt: AttemptSummary, grouped: boolean) => (
    <AttemptRow
      key={attempt.id}
      attempt={attempt}
      delta={
        attempt.score !== null && attempt.previous_score !== null
          ? attempt.score - attempt.previous_score
          : undefined
      }
      grouped={grouped}
      onOpen={setPeekId}
    />
  )

  return (
    <div className="grid grid-cols-1 gap-4">
      <HistoryToolbar grouping={grouping} onGrouping={setGrouping} />
      <DataTable columns={columnsFor(grouping)} label="Attempts">
        {grouping === 'flat'
          ? attempts.map((attempt) => row(attempt, false))
          : groupByScenario(attempts).map(({ scenarioId, attempts: group }) => [
              <tr key={scenarioId} className="bg-sunken/60">
                <th
                  scope="rowgroup"
                  colSpan={5}
                  className="text-small text-fg h-9 px-3 text-left font-medium"
                >
                  <span className="inline-flex items-center gap-2">
                    {group[0].scenario.title}
                    <Badge
                      variant={
                        stageLabelOf(group[0].scenario) === RETIRED_LABEL ? 'outline' : 'sky'
                      }
                    >
                      {stageLabelOf(group[0].scenario)}
                    </Badge>
                    <span className="text-muted font-normal">
                      {group.length} {group.length === 1 ? 'attempt' : 'attempts'}
                    </span>
                  </span>
                </th>
              </tr>,
              ...group.map((attempt) => row(attempt, true)),
            ])}
      </DataTable>
      {next && (
        <div className="grid justify-items-center gap-2">
          <Button variant="secondary" onClick={loadOlder} disabled={loading}>
            {loading ? 'Loading…' : 'Load older attempts'}
          </Button>
          {loadFailed && (
            <p role="alert" className="text-small text-muted">
              Older attempts could not be loaded. Try again.
            </p>
          )}
        </div>
      )}
      <AttemptPeek attemptId={peekId} onClose={() => setPeekId(null)} />
    </div>
  )
}
