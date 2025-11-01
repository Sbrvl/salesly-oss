import { describe, expect, it } from 'vitest'
import { isTypingTarget, resolveShortcut } from './shortcuts'

describe('resolveShortcut', () => {
  it('navigates on G then P within the chord window', () => {
    const first = resolveShortcut('g', null, 1000)
    expect(first).toEqual({ action: null, pendingSince: 1000 })
    expect(resolveShortcut('p', first.pendingSince, 1500).action).toEqual({
      type: 'navigate',
      href: '/practice',
    })
  })

  it('drops a stale chord', () => {
    expect(resolveShortcut('h', 1000, 2500).action).toBeNull()
  })

  it('handles single-key shortcuts', () => {
    expect(resolveShortcut('n', null, 0).action).toEqual({ type: 'navigate', href: '/practice' })
    expect(resolveShortcut('?', null, 0).action).toEqual({ type: 'help' })
    expect(resolveShortcut('x', null, 0).action).toBeNull()
  })
})

describe('isTypingTarget', () => {
  it('detects fields and editable content', () => {
    expect(isTypingTarget({ tagName: 'INPUT' })).toBe(true)
    expect(isTypingTarget({ tagName: 'TEXTAREA' })).toBe(true)
    expect(isTypingTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true)
    expect(isTypingTarget({ tagName: 'BUTTON' })).toBe(false)
    expect(isTypingTarget(null)).toBe(false)
  })
})
