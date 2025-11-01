'use client'

import { useCallback, useEffect, useReducer, useRef } from 'react'
import { attemptError, errorForStatus } from '@/lib/feedback/errors'
import { feedbackReducer, initialFeedback, type FeedbackState } from '@/lib/feedback/reducer'
import { createSseParser, toCoachEvent } from '@/lib/feedback/sse'
import type { AttemptRequest } from '@/lib/schemas'

/**
 * Posts an answer, or reconnects to one still grading, and folds the coach's event stream into
 * feedback state. One request at a time: a second call while one is in flight is ignored. Leaving
 * the page closes the stream; the grading itself carries on in the coach.
 */
export function useAttemptStream(initial: FeedbackState = initialFeedback) {
  const [state, dispatch] = useReducer(feedbackReducer, initial)
  const inFlight = useRef<AbortController | null>(null)

  // Unmount (or Strict Mode's simulated one) closes the stream and frees the slot, so a remount
  // can reconnect.
  useEffect(
    () => () => {
      inFlight.current?.abort()
      inFlight.current = null
    },
    [],
  )

  const follow = useCallback(async (request: (signal: AbortSignal) => Promise<Response>) => {
    if (inFlight.current && !inFlight.current.signal.aborted) return
    const controller = new AbortController()
    inFlight.current = controller
    dispatch({ type: 'submit' })
    try {
      const response = await request(controller.signal)
      if (!response.ok || !response.body) {
        const refused = await response.json().catch(() => null)
        dispatch({ type: 'fail', error: errorForStatus(response.status, refused) })
        return
      }
      const parse = createSseParser()
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        for (const raw of parse(value)) {
          const event = toCoachEvent(raw)
          if (event) dispatch({ type: 'event', event })
        }
      }
      dispatch({ type: 'end' })
    } catch {
      if (!controller.signal.aborted) dispatch({ type: 'fail', error: attemptError('network') })
    } finally {
      if (inFlight.current === controller) inFlight.current = null
    }
  }, [])

  const submit = useCallback(
    (body: AttemptRequest) =>
      follow((signal) =>
        fetch('/api/attempts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal,
        }),
      ),
    [follow],
  )

  /** Replays an attempt that is still grading (after a reload), then follows it live. */
  const resume = useCallback(
    (attemptId: string) =>
      follow((signal) => fetch(`/api/attempts/${attemptId}/events`, { signal })),
    [follow],
  )

  const reset = useCallback(() => {
    inFlight.current?.abort()
    inFlight.current = null
    dispatch({ type: 'reset' })
  }, [])

  /** Grading died without a word (past the pending timeout): offer to send the answer again. */
  const interrupt = useCallback(() => {
    inFlight.current?.abort()
    inFlight.current = null
    dispatch({ type: 'fail', error: attemptError('interrupted') })
  }, [])

  return { state, submit, resume, interrupt, reset }
}
