// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react'
import { StrictMode, useEffect } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useAttemptStream } from './use-attempt-stream'

const sse = (events: [string, unknown][]) =>
  new Response(
    events.map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join(''),
    { headers: { 'Content-Type': 'text/event-stream' } },
  )

afterEach(() => vi.unstubAllGlobals())

describe('useAttemptStream', () => {
  it('reconnects under Strict Mode, whose double effect aborts the first request', async () => {
    // Like a real fetch, an abort before the response arrives rejects it.
    const fetchMock = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((resolve, reject) => {
          const timer = setTimeout(
            () =>
              resolve(
                sse([
                  ['attempt', { attempt_id: 'a1', scenario_id: 's1' }],
                  ['score', { score: 64 }],
                  ['done', { status: 'evaluated' }],
                ]),
              ),
            10,
          )
          init?.signal?.addEventListener('abort', () => {
            clearTimeout(timer)
            reject(new DOMException('aborted', 'AbortError'))
          })
        }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(
      () => {
        const stream = useAttemptStream()
        useEffect(() => {
          void stream.resume('a1')
          // eslint-disable-next-line react-hooks/exhaustive-deps -- once, like the workspace
        }, [])
        return stream
      },
      { wrapper: StrictMode },
    )
    await waitFor(() => expect(result.current.state.phase).toBe('evaluated'))
    expect(result.current.state.score).toBe(64)
    expect(fetchMock).toHaveBeenCalledWith('/api/attempts/a1/events', expect.anything())
  })
})
