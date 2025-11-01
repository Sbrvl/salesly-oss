'use client'

import { criterionSlots, type FeedbackState, type RubricCriterion } from '@/lib/feedback/reducer'
import type { SpeechMetrics } from '@/lib/speech'
import { CoachSummary } from './coach-summary'
import { CriterionList } from './criterion-list'
import { DeliveryMetrics } from './delivery-metrics'
import { DisagreeForm } from './disagree-form'
import { FollowUps } from './follow-ups'
import { RedFlags } from './red-flags'
import { ReferenceAnswer } from './reference-answer'
import { RetryComparison } from './retry-comparison'
import { ScoreCard } from './score-card'

export type ParentSnapshot = {
  attemptId: string
  answer: string
  score: number | null
  criteria: FeedbackState['criteria']
}

/**
 * Everything beside the answer. While streaming, the coach note is written last, so it sits
 * last: it only grows at the bottom and never pushes criteria the user is reading.
 */
export function FeedbackBody({
  state,
  rubric,
  answer,
  scenarioId,
  speech,
  parent,
  onAnswerFollowUp,
  live = false,
}: {
  state: FeedbackState
  /** While grading, the scenario's criteria show as placeholders that fill in as they arrive. */
  rubric?: RubricCriterion[]
  answer: string
  scenarioId: string
  speech?: SpeechMetrics | null
  parent?: ParentSnapshot | null
  onAnswerFollowUp?: (question: string) => void
  live?: boolean
}) {
  const evaluated = state.phase === 'evaluated'
  const grading =
    state.phase === 'submitting' || state.phase === 'streaming' || state.phase === 'waiting'
  const slots = criterionSlots(grading ? (rubric ?? []) : [], state.criteria)
  return (
    <div className="grid grid-cols-1 gap-6">
      <ScoreCard
        score={state.score}
        previous={parent?.score}
        criteriaCount={state.criteria.length}
        animate={live}
      />
      <CriterionList slots={slots} />
      <RedFlags flags={state.redFlags} />
      {speech && <DeliveryMetrics metrics={speech} />}
      <FollowUps questions={state.followUps} onAnswer={evaluated ? onAnswerFollowUp : undefined} />
      <CoachSummary text={state.summary} streaming={state.phase === 'streaming'} />
      {evaluated && parent && (
        <RetryComparison parent={parent} current={{ answer, criteria: state.criteria }} />
      )}
      {evaluated && state.attemptId && (
        <div className="border-border grid gap-4 border-t pt-4">
          <ReferenceAnswer scenarioId={scenarioId} />
          <DisagreeForm attemptId={state.attemptId} />
        </div>
      )}
    </div>
  )
}
