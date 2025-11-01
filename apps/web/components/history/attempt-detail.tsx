'use client'

import { RotateCcwIcon } from 'lucide-react'
import Link from 'next/link'
import type { ParentSnapshot } from '@/components/feedback/feedback-body'
import { FeedbackBody } from '@/components/feedback/feedback-body'
import { HighlightProvider } from '@/components/feedback/highlight-context'
import { HighlightedAnswer } from '@/components/feedback/highlighted-answer'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { AttemptDetail } from '@/lib/data/attempts'
import { feedbackFromEvaluation } from '@/lib/feedback/reducer'
import { formatDate } from '@/lib/format'
import { RETIRED_LABEL } from '@/lib/scenarios'
import { cn } from '@/lib/utils'
import { ScenarioBadges } from '@/components/practice/scenario-header'

function parentSnapshot(parent: AttemptDetail['parent']): ParentSnapshot | null {
  if (!parent?.evaluation) return null
  const { score, criteria } = feedbackFromEvaluation(parent.evaluation)
  return { attemptId: parent.id, answer: parent.answer, score, criteria }
}

/**
 * A past attempt, read-only, with the same feedback components as the live workspace. The line
 * shown is the one stored with the attempt, so a later product rename does not rewrite history.
 */
export function AttemptDetailView({
  detail,
  wide = false,
}: {
  detail: AttemptDetail
  wide?: boolean
}) {
  const state = detail.evaluation ? feedbackFromEvaluation(detail.evaluation) : null
  const retired = detail.scenario.archived_at !== null
  return (
    <HighlightProvider>
      <article className="grid grid-cols-1 gap-6">
        <header className="grid grid-cols-1 gap-2">
          <div className="text-small text-muted flex flex-wrap items-center gap-2">
            {retired ? (
              <Badge variant="outline">{RETIRED_LABEL}</Badge>
            ) : (
              <ScenarioBadges scenario={detail.scenario} />
            )}
            <span>{detail.scenario.skill}</span>
            <span aria-hidden>·</span>
            <time dateTime={detail.createdAt}>{formatDate(detail.createdAt)}</time>
            <span aria-hidden>·</span>
            <span className="capitalize">{detail.mode}</span>
            {detail.parent && <Badge variant="outline">Retry</Badge>}
          </div>
          <h2 className="text-h2 text-fg">
            {retired ? (
              detail.scenario.title
            ) : (
              <Link href={`/practice/${detail.scenario.slug}`} className="hover:underline">
                {detail.scenario.title}
              </Link>
            )}
          </h2>
          {detail.scenario.buyer_persona && (
            <p className="text-small text-muted">On the line: {detail.scenario.buyer_persona}</p>
          )}
          <p className="text-body text-muted max-w-[68ch]">They said: “{detail.prompt}”</p>
        </header>
        <div className={cn('grid items-start gap-8', wide && 'lg:grid-cols-2')}>
          <section
            aria-label="Your answer"
            className="bg-surface border-border rounded-lg border p-5"
          >
            <HighlightedAnswer
              answer={detail.answer}
              criteria={state?.criteria ?? []}
              redFlags={state?.redFlags ?? []}
            />
          </section>
          {state ? (
            <FeedbackBody
              state={state}
              answer={detail.answer}
              scenarioId={detail.scenario.id}
              speech={detail.speech}
              parent={parentSnapshot(detail.parent)}
            />
          ) : detail.status === 'failed' && !retired ? (
            <div className="grid grid-cols-1 justify-items-start gap-3">
              <div className="grid grid-cols-1 gap-1">
                <h3 className="text-small text-fg font-medium">Interrupted</h3>
                <p className="text-small text-muted">
                  Grading stopped before a score, for example after a reload or a dropped
                  connection. It does not count against you, and your answer is kept.
                </p>
              </div>
              <Button asChild variant="secondary" size="sm">
                {/* Only the attempt id travels; the page loads the answer through RLS. */}
                <Link href={`/practice/${detail.scenario.slug}?retry=${detail.id}`}>
                  <RotateCcwIcon aria-hidden />
                  Try again with this answer
                </Link>
              </Button>
            </div>
          ) : (
            <p className="text-small text-muted">
              {detail.status === 'failed'
                ? 'Grading was interrupted. The scenario is retired, so it cannot be retried.'
                : 'This attempt is still being graded, or grading was interrupted.'}
            </p>
          )}
        </div>
      </article>
    </HighlightProvider>
  )
}
