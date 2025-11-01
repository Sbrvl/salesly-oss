import { describe, expect, it } from 'vitest'
import { MIN_ANSWER_WORDS } from '../schemas'
import { errorForStatus, localTime } from './errors'

describe('errorForStatus', () => {
  it.each([
    [401, 'auth'],
    [429, 'rate_limit'],
    [404, 'invalid'],
    [422, 'too_short'],
    [502, 'unavailable'],
    [503, 'unavailable'],
  ] as const)('%i -> %s', (status, kind) => {
    expect(errorForStatus(status).kind).toBe(kind)
  })

  it.each([
    [409, { error: 'profile_incomplete' }, 'profile'],
    [409, { error: 'round_conflict' }, 'round_conflict'],
    [409, { error: 'round_abandoned' }, 'round_abandoned'],
    [422, { error: 'archived' }, 'archived'],
  ] as const)('%i %o -> %s', (status, body, kind) => {
    expect(errorForStatus(status, body).kind).toBe(kind)
  })

  it('gives a 422 the same words as the client-side minimum', () => {
    expect(errorForStatus(422).message).toContain(String(MIN_ANSWER_WORDS))
  })

  it('always says the answer is kept when it is', () => {
    for (const status of [401, 429, 502]) {
      expect(errorForStatus(status).message).toMatch(/answer is kept/i)
    }
  })
})

describe('errorForStatus with the proxy body', () => {
  const now = new Date('2026-12-19T12:00:00Z')
  const resets_at = '2026-12-19T15:30:00Z'

  it('says when the user can practise again', () => {
    const error = errorForStatus(429, { error: 'rate_limit', resets_at }, now)
    expect(error.kind).toBe('rate_limit')
    expect(error.message).toContain(`You can practise again at ${localTime(resets_at, now)}`)
  })

  it('does not blame the user for the global budget', () => {
    const error = errorForStatus(429, { error: 'budget', resets_at }, now)
    expect(error.kind).toBe('budget')
    expect(error.message).toMatch(/everyone/)
    expect(error.message).not.toMatch(/you have used/i)
  })

  it('keeps a 422 that is not about length as invalid', () => {
    expect(errorForStatus(422, { error: 'invalid' }).kind).toBe('invalid')
  })
})

describe('localTime', () => {
  it('adds the weekday when the reset is not today', () => {
    const now = new Date(2026, 11, 19, 10, 0)
    expect(localTime(new Date(2026, 11, 19, 15, 30).toISOString(), now)).not.toMatch(/[A-Za-z]{3}/)
    expect(localTime(new Date(2026, 11, 20, 9, 0).toISOString(), now)).toMatch(/[A-Za-z]{3}/)
  })
})
