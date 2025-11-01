import { z } from 'zod'

/** An unsent answer, kept per scenario in sessionStorage so an error or a reload never loses it. */
const draftSchema = z.object({
  answer: z.string(),
  prompt: z.string().optional(),
  parentAttemptId: z.string().optional(),
})
export type Draft = z.infer<typeof draftSchema>

type DraftStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export const draftKey = (scenarioId: string) => `salesly:draft:${scenarioId}`

export function readDraft(storage: DraftStorage | null, scenarioId: string): Draft | null {
  try {
    const raw = storage?.getItem(draftKey(scenarioId))
    if (!raw) return null
    const parsed = draftSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

/** Storage can be full or blocked (private mode); a draft is a convenience, so failures are ignored. */
export function writeDraft(storage: DraftStorage | null, scenarioId: string, draft: Draft): void {
  try {
    if (!draft.answer.trim()) storage?.removeItem(draftKey(scenarioId))
    else storage?.setItem(draftKey(scenarioId), JSON.stringify(draft))
  } catch {}
}

export function clearDraft(storage: DraftStorage | null, scenarioId: string): void {
  try {
    storage?.removeItem(draftKey(scenarioId))
  } catch {}
}
