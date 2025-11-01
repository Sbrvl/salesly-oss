'use client'

import { useCallback, useEffect, useReducer, useRef } from 'react'
import { attemptError, errorForStatus } from '@/lib/feedback/errors'
import { feedbackReducer, initialFeedback } from '@/lib/feedback/reducer'
import { createSseParser, toCoachEvent } from '@/lib/feedback/sse'
import type { AttemptRequest } from '@/lib/schemas'

/**
 * Posts an answer and folds the coach's event stream into feedback state. One request at a
 * time: a second submit while one is in flight is ignored. Leaving the page aborts the request.
 */
export function useAttemptStream() {
  const [state, dispatch] = useReducer(feedbackReducer, initialFeedback)
  const inFlight = useRef<AbortController | null>(null)

  useEffect(() => () => inFlight.current?.abort(), [])

  const submit = useCallback(async (body: AttemptRequest) => {
    if (inFlight.current) return
    const controller = new AbortController()
    inFlight.current = controller
    dispatch({ type: 'submit' })
    try {
      const response = await fetch('/api/attempts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      })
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

  const reset = useCallback(() => {
    inFlight.current?.abort()
    inFlight.current = null
    dispatch({ type: 'reset' })
  }, [])

  return { state, submit, reset }
}
