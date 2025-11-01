'use client'

import type { PracticeKind } from '@/lib/scenarios'
import { cn } from '@/lib/utils'

export type Grouping = 'scenario' | 'flat'

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="bg-sunken inline-flex gap-0.5 rounded-md p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'text-small text-muted h-7 rounded-sm px-3 transition-colors duration-120',
            value === option.value ? 'bg-surface text-fg shadow-raised' : 'hover:text-fg',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function HistoryToolbar({
  grouping,
  onGrouping,
  kind,
  onKind,
}: {
  grouping: Grouping
  onGrouping: (value: Grouping) => void
  kind: PracticeKind | 'all'
  onKind: (value: PracticeKind | 'all') => void
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Segmented
        label="Filter by kind"
        value={kind}
        onChange={onKind}
        options={[
          { value: 'all', label: 'All' },
          { value: 'sales', label: 'Sales' },
          { value: 'interview', label: 'Interview' },
        ]}
      />
      <Segmented
        label="Group attempts"
        value={grouping}
        onChange={onGrouping}
        options={[
          { value: 'scenario', label: 'By scenario' },
          { value: 'flat', label: 'All attempts' },
        ]}
      />
    </div>
  )
}
