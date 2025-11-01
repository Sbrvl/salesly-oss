'use client'

import { useRouter } from 'next/navigation'
import { ErrorState } from '@/components/error-state'
import { formatUsd } from '@/lib/format'
import type { CoachConfig } from '@/lib/schemas'

export function CoachSection({ config }: { config: CoachConfig | null }) {
  const router = useRouter()
  if (!config) {
    return (
      <ErrorState
        title="Coach unreachable"
        description="The coach service is not reachable right now, so its settings cannot be shown."
        onRetry={() => router.refresh()}
      />
    )
  }
  const rows = [
    { label: 'Grading model', value: config.grader_model },
    { label: 'Coaching model', value: config.coach_model },
    {
      label: 'Estimated cost per attempt',
      value: formatUsd(config.estimated_cost_usd_per_attempt),
    },
    { label: 'Daily attempt limit', value: String(config.daily_attempt_limit) },
    {
      label: 'Longest answer',
      value: `${new Intl.NumberFormat('en').format(config.max_answer_chars)} characters`,
    },
    { label: 'Voice answers', value: config.voice_enabled ? 'On' : 'Off' },
  ]
  return (
    <dl className="border-border grid gap-px overflow-hidden rounded-lg border">
      {rows.map((row) => (
        <div
          key={row.label}
          className="bg-surface flex items-center justify-between gap-4 px-4 py-3"
        >
          <dt className="text-small text-muted">{row.label}</dt>
          <dd className="text-small text-fg truncate font-mono">{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}
