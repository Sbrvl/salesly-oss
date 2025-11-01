'use client'

import { useState, useTransition } from 'react'
import { DataTable } from '@/components/data-table'
import { Badge } from '@/components/ui/badge'
import type { AttemptSummary } from '@/lib/data/attempts'
import { Button } from '@/components/ui/button'
import { loadOlderAttempts } from '@/lib/actions/attempts'
import { appendPage, groupByScenario, type HistoryCursor } from '@/lib/history'
import { kindLabels, kindTones, type PracticeKind } from '@/lib/scenarios'
import { AttemptPeek } from './attempt-peek'
import { AttemptRow } from './attempt-row'
import { HistoryToolbar, type Grouping } from './history-toolbar'

const columns = [
  { label: 'Scenario' },
  { label: 'Kind', className: 'w-24 max-sm:hidden' },
  { label: 'Score', className: 'w-40' },
  { label: 'Levels', className: 'w-28 max-md:hidden' },
  { label: 'Change', className: 'w-20 text-right' },
  { label: 'Date', className: 'w-32 text-right max-sm:hidden' },
]

/** Notion-like attempt table: grouped by scenario by default, filterable, with a side peek. */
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
  const [kind, setKind] = useState<PracticeKind | 'all'>('all')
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
  const visible = kind === 'all' ? attempts : attempts.filter((a) => a.scenario.kind === kind)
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
      <HistoryToolbar grouping={grouping} onGrouping={setGrouping} kind={kind} onKind={setKind} />
      {visible.length === 0 ? (
        <p className="text-small text-muted py-8 text-center">No attempts of this kind yet.</p>
      ) : (
        <DataTable columns={columns} label="Attempts">
          {grouping === 'flat'
            ? visible.map((attempt) => row(attempt, false))
            : groupByScenario(visible).map(({ scenarioId, attempts: group }) => [
                <tr key={scenarioId} className="bg-sunken/60">
                  <th
                    scope="rowgroup"
                    colSpan={6}
                    className="text-small text-fg h-9 px-3 text-left font-medium"
                  >
                    <span className="inline-flex items-center gap-2">
                      {group[0].scenario.title}
                      <Badge variant={kindTones[group[0].scenario.kind]}>
                        {kindLabels[group[0].scenario.kind]}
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
      )}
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
