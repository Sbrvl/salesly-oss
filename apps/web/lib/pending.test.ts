import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PENDING_TIMEOUT_SECONDS,
  isStalePending,
  pendingTimeoutMs,
  pollDelayMs,
} from './pending'

describe('pending attempts', () => {
  it('uses the same default timeout as the coach', () => {
    const db = readFileSync(
      new URL('../../../services/coach/src/coach/db.py', import.meta.url),
      'utf8',
    )
    const coach = Number(/^DEFAULT_PENDING_TIMEOUT_SECONDS = ([\d.]+)$/m.exec(db)?.[1])
    expect(coach).toBe(DEFAULT_PENDING_TIMEOUT_SECONDS)
  })

  it('prefers the timeout the coach reports', () => {
    expect(pendingTimeoutMs(null)).toBe(780_000)
    expect(pendingTimeoutMs({ pending_timeout_seconds: 3700 })).toBe(3_700_000)
  })

  it('reads only an old pending attempt as interrupted', () => {
    const now = Date.parse('2026-12-19T12:00:00Z')
    const old = { status: 'pending', created_at: '2026-12-19T11:45:00Z' }
    expect(isStalePending(old, 780_000, now)).toBe(true)
    expect(isStalePending({ ...old, created_at: '2026-12-19T11:55:00Z' }, 780_000, now)).toBe(false)
    expect(isStalePending({ ...old, status: 'evaluated' }, 780_000, now)).toBe(false)
  })

  it('backs off polling to a ceiling', () => {
    expect([0, 1, 2, 3, 9].map(pollDelayMs)).toEqual([4000, 8000, 16_000, 30_000, 30_000])
  })
})
