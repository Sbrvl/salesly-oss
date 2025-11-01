'use client'

import { useEffect, useState } from 'react'
import { clearDraft, readDraft, writeDraft, type Draft } from '@/lib/drafts'

const storage = () => (typeof window === 'undefined' ? null : window.sessionStorage)

/** Answer text mirrored to sessionStorage, so an error, a reload or a crash never loses it. */
export function useDraft(scenarioId: string, restored?: Draft) {
  const [draft, setDraft] = useState<Draft>({ answer: '' })

  // Restored after mount: sessionStorage does not exist during server rendering.
  useEffect(() => {
    // An interrupted attempt the user chose to retry wins over an older unsent draft.
    const saved = restored ?? readDraft(storage(), scenarioId)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from storage
    if (saved) setDraft(saved)
    if (restored) writeDraft(storage(), scenarioId, restored)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restore once per scenario
  }, [scenarioId])

  function update(next: Draft) {
    setDraft(next)
    writeDraft(storage(), scenarioId, next)
  }

  function clear(next: Draft = { answer: '' }) {
    setDraft(next)
    clearDraft(storage(), scenarioId)
  }

  return { draft, update, clear }
}
