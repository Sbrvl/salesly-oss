import { ArrowDownRightIcon, ArrowRightIcon, ArrowUpRightIcon } from 'lucide-react'
import { ScoreBadge } from '@/components/score-badge'
import type { SkillProgress } from '@/lib/data/progress'
import { formatDate } from '@/lib/format'
import { trend, type Trend } from '@/lib/progress'
import { callStageLabels, callStages, groupByCallStage } from '@/lib/scenarios'

const trendCopy: Record<Trend, { label: string; icon: typeof ArrowRightIcon; className: string }> =
  {
    up: { label: 'Improving', icon: ArrowUpRightIcon, className: 'text-success' },
    down: { label: 'Slipping', icon: ArrowDownRightIcon, className: 'text-danger' },
    flat: { label: 'Steady', icon: ArrowRightIcon, className: 'text-muted' },
  }

function TrendLabel({ value }: { value: Trend | null }) {
  if (!value) return null
  const { label, icon: Icon, className } = trendCopy[value]
  return (
    <span className="text-small text-muted inline-flex items-center gap-1">
      <Icon className={`size-3.5 ${className}`} aria-hidden />
      {label}
    </span>
  )
}

/** One grid of skills in call order, each card naming its stage; retired scenarios' skills come last. */
export function SkillCards({ skills }: { skills: SkillProgress[] }) {
  const ordered = [
    ...groupByCallStage(skills).flatMap(({ stage, items }) =>
      items.map((skill) => ({ skill, stage: callStageLabels[stage] })),
    ),
    ...skills
      .filter(({ call_stage }) => !callStages.some((s) => s === call_stage))
      .map((skill) => ({ skill, stage: 'Retired scenarios' })),
  ]
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {ordered.map(({ skill, stage }) => (
        <li key={skill.skill} className="bg-sunken grid content-start gap-3 rounded-lg p-5">
          <div className="grid gap-1">
            <p className="text-micro text-muted font-mono uppercase">{stage}</p>
            <h3 className="text-body text-fg font-medium">{skill.skill}</h3>
          </div>
          <dl className="grid grid-cols-2 gap-2">
            <div className="grid grid-cols-1 gap-1">
              <dt className="text-micro text-muted font-mono uppercase">Average</dt>
              <dd>
                {skill.average_score === null ? '—' : <ScoreBadge score={skill.average_score} />}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-1">
              <dt className="text-micro text-muted font-mono uppercase">Latest</dt>
              <dd>{skill.last_score === null ? '—' : <ScoreBadge score={skill.last_score} />}</dd>
            </div>
          </dl>
          <div className="flex items-center justify-between gap-2">
            <TrendLabel value={trend(skill.average_score, skill.last_score)} />
            <span className="text-small text-muted">
              {skill.attempts} {skill.attempts === 1 ? 'attempt' : 'attempts'}
              {skill.last_attempted_at && <> · {formatDate(skill.last_attempted_at)}</>}
            </span>
          </div>
        </li>
      ))}
    </ul>
  )
}
