import { describe, expect, it } from 'vitest'
import type { CoachEvent } from './events'
import { criterionSlots, feedbackReducer, initialFeedback, type FeedbackState } from './reducer'

const run = (events: CoachEvent[], from: FeedbackState = initialFeedback) =>
  events.reduce(
    (state, event) => feedbackReducer(state, { type: 'event', event }),
    feedbackReducer(from, { type: 'submit' }),
  )

const verified = {
  phase: 'verified' as const,
  id: 'ack',
  label: 'Acknowledges',
  weight: 1,
  level: 2 as const,
  evidence: [{ quote: 'I hear you', start: 0, end: 10 }],
  rationale: 'Names the concern.',
  supported: true,
}

describe('feedbackReducer', () => {
  it('reveals criteria as they arrive and replaces a graded one when verified', () => {
    const state = run([
      { event: 'attempt', data: { attempt_id: 'a1', scenario_id: 's1' } },
      { event: 'stage', data: { stage: 'grading' } },
      {
        event: 'criterion',
        data: { phase: 'graded', id: 'ack', label: 'Acknowledges', level: 3, rationale: 'r' },
      },
    ])
    expect(state.attemptId).toBe('a1')
    expect(state.criteria).toEqual([
      expect.objectContaining({ id: 'ack', level: 3, verified: false, supported: null }),
    ])
    const next = feedbackReducer(state, {
      type: 'event',
      event: { event: 'criterion', data: verified },
    })
    expect(next.criteria).toHaveLength(1)
    expect(next.criteria[0]).toMatchObject({ level: 2, verified: true, supported: true })
  })

  it('holds the score back until the evaluation is saved', () => {
    const state = run([
      { event: 'score', data: { score: 64 } },
      { event: 'summary_delta', data: { text: 'Good ' } },
      { event: 'summary_delta', data: { text: 'start.' } },
    ])
    expect(state.score).toBeNull()
    expect(state.summary).toBe('Good start.')
    const done = feedbackReducer(state, {
      type: 'event',
      event: { event: 'done', data: { status: 'evaluated' } },
    })
    expect(done).toMatchObject({ phase: 'evaluated', score: 64 })
  })

  it('takes the stored evaluation as the final word', () => {
    const state = run([
      {
        event: 'evaluation',
        data: {
          attempt_id: 'a1',
          score: 50,
          criteria: [{ ...verified }],
          red_flags: [],
          follow_ups: ['What would you ask next?'],
          summary: 'Final summary.',
        },
      },
      { event: 'done', data: { status: 'evaluated' } },
    ])
    expect(state).toMatchObject({ phase: 'evaluated', score: 50, summary: 'Final summary.' })
    expect(state.followUps).toEqual(['What would you ask next?'])
  })

  it('fails with the coach message and never shows a score', () => {
    const state = run([
      { event: 'score', data: { score: 80 } },
      { event: 'error', data: { code: 'evaluation_failed', message: 'Try again.' } },
      { event: 'done', data: { status: 'failed' } },
    ])
    expect(state).toMatchObject({ phase: 'failed', score: null })
    expect(state.error?.kind).toBe('model')
    expect(state.error?.message).toMatch(/answer is kept/)
  })

  it('waits for the stored row when a replay finds no live grading', () => {
    expect(run([{ event: 'done', data: { status: 'pending' } }]).phase).toBe('waiting')
    // A lone evaluated done: graded on another server, so the score is read from the database.
    expect(run([{ event: 'done', data: { status: 'evaluated' } }]).phase).toBe('waiting')
  })

  it('treats a stream that ends without done as a dropped connection', () => {
    const state = feedbackReducer(run([{ event: 'stage', data: { stage: 'grading' } }]), {
      type: 'end',
    })
    expect(state.error?.kind).toBe('network')
  })

  it('ignores events after the attempt has finished', () => {
    const done = run([
      { event: 'score', data: { score: 10 } },
      { event: 'done', data: { status: 'evaluated' } },
    ])
    const after = feedbackReducer(done, {
      type: 'event',
      event: { event: 'score', data: { score: 99 } },
    })
    expect(after.score).toBe(10)
  })
})

describe('criterionSlots', () => {
  const rubric = [
    { id: 'ack', label: 'Acknowledges' },
    { id: 'probe', label: 'Probes budget' },
  ]
  const probe = { ...verified, id: 'probe', label: 'Probes budget', verified: true }

  it('lists every rubric criterion as a placeholder before any arrive', () => {
    expect(criterionSlots(rubric, [])).toEqual([
      { id: 'ack', label: 'Acknowledges', criterion: null },
      { id: 'probe', label: 'Probes budget', criterion: null },
    ])
  })

  it('fills placeholders in rubric order as criteria arrive', () => {
    expect(criterionSlots(rubric, [probe]).map((slot) => slot.criterion?.id ?? null)).toEqual([
      null,
      'probe',
    ])
  })

  it('keeps a criterion the rubric did not list, after the rest', () => {
    const extra = { ...probe, id: 'extra', label: 'Extra' }
    expect(criterionSlots(rubric, [extra]).map(({ id }) => id)).toEqual(['ack', 'probe', 'extra'])
  })
})
