import type { CoachEvent, CriterionResult, EvaluationView, RedFlagHit, Stage } from './events'
import { attemptError, type AttemptError } from './errors'

/** A criterion as the stream reveals it: graded first, then verified against the answer. */
export type CriterionView = Omit<CriterionResult, 'weight' | 'supported'> & {
  weight: number | null
  supported: boolean | null
  verified: boolean
}

/** waiting: a replay found no live grading here, so the stored row is the only source left. */
export type FeedbackPhase = 'idle' | 'submitting' | 'streaming' | 'evaluated' | 'failed' | 'waiting'

export type FeedbackState = {
  phase: FeedbackPhase
  attemptId: string | null
  stage: Stage | null
  criteria: CriterionView[]
  redFlags: RedFlagHit[]
  followUps: string[]
  summary: string
  /** Held back until the evaluation is saved, so the number is the last thing revealed. */
  pendingScore: number | null
  score: number | null
  error: AttemptError | null
}

export type FeedbackAction =
  | { type: 'submit' }
  | { type: 'event'; event: CoachEvent }
  | { type: 'end' }
  | { type: 'fail'; error: AttemptError }
  | { type: 'reset' }

export const initialFeedback: FeedbackState = {
  phase: 'idle',
  attemptId: null,
  stage: null,
  criteria: [],
  redFlags: [],
  followUps: [],
  summary: '',
  pendingScore: null,
  score: null,
  error: null,
}

const verified = (criterion: CriterionResult): CriterionView => ({ ...criterion, verified: true })

/** Builds the finished state from a stored evaluation, for history and read-only views. */
export function feedbackFromEvaluation(evaluation: EvaluationView): FeedbackState {
  return {
    ...initialFeedback,
    phase: 'evaluated',
    attemptId: evaluation.attempt_id,
    criteria: evaluation.criteria.map(verified),
    redFlags: evaluation.red_flags,
    followUps: evaluation.follow_ups,
    summary: evaluation.summary,
    pendingScore: evaluation.score,
    score: evaluation.score,
  }
}

export type RubricCriterion = { id: string; label: string }
export type CriterionSlot = RubricCriterion & { criterion: CriterionView | null }

/** The rubric's criteria in order, each filled once the coach grades it; unknown ids go last. */
export function criterionSlots(
  rubric: RubricCriterion[],
  criteria: CriterionView[],
): CriterionSlot[] {
  const byId = new Map(criteria.map((criterion) => [criterion.id, criterion]))
  const listed = new Set(rubric.map(({ id }) => id))
  return [
    ...rubric.map(({ id, label }) => ({ id, label, criterion: byId.get(id) ?? null })),
    ...criteria
      .filter(({ id }) => !listed.has(id))
      .map((criterion) => ({ id: criterion.id, label: criterion.label, criterion })),
  ]
}

function upsert(list: CriterionView[], next: CriterionView): CriterionView[] {
  const index = list.findIndex(({ id }) => id === next.id)
  return index === -1 ? [...list, next] : list.with(index, next)
}

function onEvent(state: FeedbackState, event: CoachEvent): FeedbackState {
  switch (event.event) {
    case 'attempt':
      return { ...state, attemptId: event.data.attempt_id }
    case 'stage':
      return { ...state, stage: event.data.stage }
    case 'criterion': {
      const { phase, ...data } = event.data
      const view: CriterionView =
        phase === 'verified'
          ? verified(data as CriterionResult)
          : { ...data, weight: null, evidence: [], supported: null, verified: false }
      return { ...state, criteria: upsert(state.criteria, view) }
    }
    case 'red_flag':
      return { ...state, redFlags: [...state.redFlags, event.data] }
    case 'score':
      return { ...state, pendingScore: event.data.score }
    case 'follow_ups':
      return { ...state, followUps: event.data.questions }
    case 'summary_delta':
      return { ...state, summary: state.summary + event.data.text }
    case 'evaluation':
      return {
        ...feedbackFromEvaluation(event.data),
        phase: 'streaming',
        score: null,
        stage: state.stage,
      }
    case 'error':
      // Our copy, not the coach's: it also tells the user their answer is kept.
      return { ...state, error: attemptError('model') }
    case 'done':
      // A lone done (nothing streamed before it) comes from a replay with no live grading here.
      const lone = state.pendingScore === null && state.criteria.length === 0
      if (event.data.status === 'pending' || (event.data.status === 'evaluated' && lone)) {
        return { ...state, phase: 'waiting', stage: null }
      }
      if (event.data.status === 'evaluated' && state.pendingScore !== null) {
        return { ...state, phase: 'evaluated', score: state.pendingScore, stage: null }
      }
      return { ...state, phase: 'failed', stage: null, error: state.error ?? attemptError('model') }
  }
}

export function feedbackReducer(state: FeedbackState, action: FeedbackAction): FeedbackState {
  switch (action.type) {
    case 'submit':
      return { ...initialFeedback, phase: 'submitting' }
    case 'event':
      if (state.phase !== 'submitting' && state.phase !== 'streaming') return state
      return { ...onEvent({ ...state, phase: 'streaming' }, action.event) }
    case 'end':
      // The body ended without a done event: the connection dropped mid-evaluation.
      if (state.phase !== 'submitting' && state.phase !== 'streaming') return state
      return { ...state, phase: 'failed', stage: null, error: attemptError('network') }
    case 'fail':
      return { ...state, phase: 'failed', stage: null, error: action.error }
    case 'reset':
      return initialFeedback
  }
}
