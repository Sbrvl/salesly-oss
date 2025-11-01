/**
 * The coach's DEFAULT_PENDING_TIMEOUT_SECONDS (services/coach/src/coach/db.py): a pending attempt
 * older than this is treated as failed. pending.test.ts keeps the two equal; a coach that sets
 * PENDING_TIMEOUT_SECONDS reports it in /v1/config, which wins.
 */
export const DEFAULT_PENDING_TIMEOUT_SECONDS = 780

export const pendingTimeoutMs = (config: { pending_timeout_seconds?: number } | null) =>
  (config?.pending_timeout_seconds ?? DEFAULT_PENDING_TIMEOUT_SECONDS) * 1000

/** When a pending attempt stops counting as still grading. */
export const pendingExpiresAt = (createdAt: string, timeoutMs: number) =>
  new Date(Date.parse(createdAt) + timeoutMs).toISOString()

/** A pending attempt past the timeout: its grading died, so it reads as interrupted. */
export const isStalePending = (
  attempt: { status: string; created_at: string },
  timeoutMs: number,
  now = Date.now(),
) => attempt.status === 'pending' && now - Date.parse(attempt.created_at) >= timeoutMs

/** Polls back off from 4 s to at most 30 s. */
export const pollDelayMs = (round: number) => Math.min(4000 * 2 ** round, 30_000)
