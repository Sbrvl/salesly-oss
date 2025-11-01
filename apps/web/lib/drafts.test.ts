import { describe, expect, it } from 'vitest'
import { clearDraft, draftKey, readDraft, writeDraft } from './drafts'

function memoryStorage() {
  const items = new Map<string, string>()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
    items,
  }
}

describe('drafts', () => {
  it('round-trips a draft per scenario', () => {
    const storage = memoryStorage()
    writeDraft(storage, 's1', { answer: 'Hello', prompt: 'Why?', parentAttemptId: 'p1' })
    expect(readDraft(storage, 's1')).toEqual({
      answer: 'Hello',
      prompt: 'Why?',
      parentAttemptId: 'p1',
    })
    expect(readDraft(storage, 's2')).toBeNull()
  })

  it('removes the draft when the answer is blank', () => {
    const storage = memoryStorage()
    writeDraft(storage, 's1', { answer: 'Hello' })
    writeDraft(storage, 's1', { answer: '   ' })
    expect(storage.items.has(draftKey('s1'))).toBe(false)
  })

  it('ignores corrupt values and storage that throws', () => {
    const storage = memoryStorage()
    storage.setItem(draftKey('s1'), '{not json')
    expect(readDraft(storage, 's1')).toBeNull()
    const broken = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('full')
      },
      removeItem: () => {
        throw new Error('blocked')
      },
    }
    expect(readDraft(broken, 's1')).toBeNull()
    expect(() => writeDraft(broken, 's1', { answer: 'x' })).not.toThrow()
    expect(() => clearDraft(broken, 's1')).not.toThrow()
    expect(readDraft(null, 's1')).toBeNull()
  })
})
