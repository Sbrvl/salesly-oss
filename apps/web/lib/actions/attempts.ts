'use server'

import { z } from 'zod'
import {
  getAttempt,
  getReferenceAnswer,
  listAttempts,
  type AttemptDetail,
  type AttemptSummary,
} from '@/lib/data/attempts'
import type { HistoryCursor } from '@/lib/history'

const cursorSchema = z.object({ createdAt: z.iso.datetime({ offset: true }), id: z.uuid() })

/** Attempt detail for the history side peek. */
export async function loadAttempt(id: string): Promise<AttemptDetail | null> {
  return getAttempt(id)
}

/** The scenario's model answer; null until the user has an evaluated attempt on it. */
export async function loadReferenceAnswer(
  scenarioId: string,
): Promise<{ ok: true; answer: string | null } | { ok: false }> {
  try {
    return { ok: true, answer: await getReferenceAnswer(scenarioId) }
  } catch {
    return { ok: false }
  }
}

/** The next page of history, older than the cursor. */
export async function loadOlderAttempts(
  cursor: HistoryCursor,
): Promise<{ ok: true; attempts: AttemptSummary[]; next: HistoryCursor | null } | { ok: false }> {
  const before = cursorSchema.safeParse(cursor)
  if (!before.success) return { ok: false }
  try {
    return { ok: true, ...(await listAttempts({ before: before.data })) }
  } catch {
    return { ok: false }
  }
}
