'use client'

import { useEffect, useState } from 'react'

/** Counts from 0 to `target` with an ease-out; jumps straight there under reduced motion. */
export function useCountUp(target: number | null, durationMs = 900): number | null {
  const [value, setValue] = useState<number | null>(null)

  useEffect(() => {
    if (target === null) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    const started = performance.now()
    const tick = (now: number) => {
      const progress = reduce ? 1 : Math.min(1, (now - started) / durationMs)
      setValue(Math.round(target * (1 - (1 - progress) ** 3)))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, durationMs])

  return target === null ? null : value
}
