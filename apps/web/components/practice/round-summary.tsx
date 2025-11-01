import Link from 'next/link'
import { LevelSummary } from '@/components/history/level-summary'
import { LevelPill, ScoreBadge } from '@/components/score-badge'
import { levelForScore } from '@/lib/levels'
import type { NextPick } from '@/lib/data/recommend'
import type { Round } from '@/lib/data/rounds'
import { summarizeRound } from '@/lib/rounds'
import { stageLabelOf } from '@/lib/scenarios'
import { UpNext } from './up-next'

/** The end of a round: every number here comes from the stored evaluations, nothing else. */
export function RoundSummary({
  moments,
  next,
}: {
  moments: Round['moments']
  next: NextPick | null
}) {
  const summary = summarizeRound(moments)
  return (
    <div className="grid grid-cols-1 gap-8">
      <header className="grid gap-2">
        <p className="text-micro text-muted font-mono uppercase">Random round</p>
        <h1 className="text-h1 text-fg">Round complete</h1>
        <p className="text-body text-muted max-w-[68ch]">
          {summary.total} moments, in call order. Open any moment to see its criteria and the quotes
          from your answer that earned each level.
        </p>
      </header>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="bg-sunken grid content-start gap-2 rounded-lg p-5">
          <dt className="text-micro text-muted font-mono uppercase">Average</dt>
          <dd className="flex items-baseline gap-3">
            {summary.average === null ? (
              <span className="text-h1 font-display text-muted">—</span>
            ) : (
              <>
                <span className="text-h1 font-display text-fg tabular-nums">
                  {summary.average}
                  <span className="text-small text-muted font-mono">/100</span>
                </span>
                <LevelPill level={levelForScore(summary.average)} />
              </>
            )}
          </dd>
        </div>
        <SkillStat label="Strongest skill" stat={summary.strongest} />
        <SkillStat label="Weakest skill" stat={summary.weakest} />
      </dl>
      <section aria-labelledby="moments-heading" className="grid gap-2">
        <h2 id="moments-heading" className="text-h3 text-fg">
          Moments
        </h2>
        <ol className="divide-border divide-y">
          {moments.map(({ scenario, attempt, retired }, index) => (
            <li
              key={scenario.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <span className="grid min-w-0 gap-0.5">
                <span className="text-micro text-muted font-mono uppercase">
                  {index + 1} · {retired ? 'Retired moment' : stageLabelOf(scenario)}
                </span>
                <span className="text-body text-fg truncate">{scenario.title}</span>
              </span>
              {retired && (
                <span className="text-small text-muted">
                  Skipped: the scenario was retired, so it is not scored
                </span>
              )}
              {attempt && (
                <span className="flex items-center gap-4">
                  <ScoreBadge score={attempt.score} />
                  <LevelSummary levels={attempt.levels} />
                  <Link
                    href={`/history/${attempt.id}`}
                    className="text-small text-accent-text rounded-sm hover:underline"
                  >
                    Criteria and quotes
                    <span className="sr-only"> for {scenario.title}</span>
                  </Link>
                </span>
              )}
            </li>
          ))}
        </ol>
        <p className="text-small text-muted">
          Average of the {summary.graded} stored scores
          {summary.retired > 0 &&
            `; ${summary.retired} retired ${summary.retired === 1 ? 'moment is' : 'moments are'} left out`}
          . Each score is the weighted mean of its criteria levels, minus 10 per red flag (30 at
          most), computed by code from verified quotes.
        </p>
      </section>
      {next && <UpNext pick={next} heading="Practise next" />}
    </div>
  )
}

function SkillStat({
  label,
  stat,
}: {
  label: string
  stat: { skill: string; score: number } | null
}) {
  return (
    <div className="bg-sunken grid content-start gap-2 rounded-lg p-5">
      <dt className="text-micro text-muted font-mono uppercase">{label}</dt>
      <dd className="grid gap-2">
        {stat ? (
          <>
            <span className="text-body-lg text-fg font-medium">{stat.skill}</span>
            <ScoreBadge score={stat.score} />
          </>
        ) : (
          <span className="text-small text-muted">Needs answers on two different skills.</span>
        )}
      </dd>
    </div>
  )
}
