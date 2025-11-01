import { describe, expect, it, vi } from 'vitest'
import { coachError, readLimited } from './proxy'

function streamOf(chunks: number[]) {
  const cancel = vi.fn()
  let index = 0
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (index === chunks.length) controller.close()
      else controller.enqueue(new Uint8Array(chunks[index++]!).fill(97))
    },
    cancel,
  })
  return { stream, cancel }
}

describe('readLimited', () => {
  it('returns every byte of a body within the limit', async () => {
    const { stream } = streamOf([3, 4])
    expect((await readLimited(stream, 7))?.length).toBe(7)
  })

  it('stops reading and cancels past the limit, whatever Content-Length said', async () => {
    const { stream, cancel } = streamOf([4, 4, 4, 4])
    expect(await readLimited(stream, 6)).toBeNull()
    expect(cancel).toHaveBeenCalled()
  })

  it('treats a missing body as empty', async () => {
    expect((await readLimited(null, 10))?.length).toBe(0)
  })
})

describe('coachError', () => {
  const resets = '2026-12-20T09:30:00+00:00'

  it('tells the per-user limit from the global budget, with the reset time', () => {
    expect(
      coachError(429, { detail: 'daily attempt limit reached', resets_at: resets }, 'attempt'),
    ).toEqual({ status: 429, body: { error: 'rate_limit', resets_at: resets } })
    expect(
      coachError(
        429,
        {
          detail: "the coach has reached today's attempt budget for everyone; try again later",
          resets_at: resets,
        },
        'attempt',
      ),
    ).toEqual({ status: 429, body: { error: 'budget', resets_at: resets } })
    expect(
      coachError(
        429,
        { detail: 'daily limit of 20 transcriptions reached', resets_at: resets },
        'transcription',
      ),
    ).toEqual({ status: 429, body: { error: 'transcription_limit', resets_at: resets } })
  })

  it('drops a reset time that is not a date', () => {
    expect(coachError(429, { resets_at: 'soon' }, 'attempt').body).toEqual({ error: 'rate_limit' })
  })

  it('never passes the coach body through', () => {
    const leaked = coachError(500, { detail: 'Traceback: provider key sk-123' }, 'attempt')
    expect(leaked).toEqual({ status: 502, body: { error: 'coach_unavailable' } })
    expect(coachError(422, { detail: [{ loc: ['body'], msg: 'x' }] }, 'attempt').body).toEqual({
      error: 'invalid',
    })
  })

  it('maps the coach too-short detail, not a validation list, to too_short', () => {
    const tooShort = { detail: 'answer has fewer than 12 words' }
    expect(coachError(422, tooShort, 'attempt')).toEqual({
      status: 422,
      body: { error: 'too_short' },
    })
  })

  it('maps an incomplete profile, a repeated round moment and a retired scenario', () => {
    expect(coachError(409, { detail: 'profile incomplete' }, 'attempt')).toEqual({
      status: 409,
      body: { error: 'profile_incomplete' },
    })
    expect(coachError(409, { detail: 'already answered in this round' }, 'attempt').body).toEqual({
      error: 'round_conflict',
    })
    expect(coachError(409, { detail: 'round is abandoned' }, 'attempt').body).toEqual({
      error: 'round_abandoned',
    })
    expect(coachError(422, { detail: 'scenario is archived' }, 'attempt').body).toEqual({
      error: 'archived',
    })
  })

  it('maps a too-short answer and voice being off', () => {
    expect(coachError(422, { detail: 'answer has fewer than 12 words' }, 'attempt').body).toEqual({
      error: 'too_short',
    })
    expect(
      coachError(503, { detail: 'voice answers are not enabled' }, 'transcription').body,
    ).toEqual({ error: 'voice_disabled' })
    expect(coachError(503, null, 'attempt')).toEqual({
      status: 503,
      body: { error: 'unavailable' },
    })
  })
})
