'use client'

import { createContext, use, useMemo, useState } from 'react'

type Highlight = { active: string | null; setActive: (id: string | null) => void }

const HighlightContext = createContext<Highlight>({ active: null, setActive: () => {} })

/** Shares the criterion under the pointer between the answer and the feedback list. */
export function HighlightProvider({ children }: { children: React.ReactNode }) {
  const [active, setActive] = useState<string | null>(null)
  const value = useMemo(() => ({ active, setActive }), [active])
  return <HighlightContext value={value}>{children}</HighlightContext>
}

export const useHighlight = () => use(HighlightContext)

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Scrolls to an element and pulses it once, so the eye lands where the click pointed. */
export function reveal(element: Element | null) {
  if (!(element instanceof HTMLElement)) return
  element.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  element.focus({ preventScroll: true })
  element.animate?.([{ opacity: 0.4 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' })
}
