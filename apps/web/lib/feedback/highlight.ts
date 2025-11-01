import type { Evidence } from './events'

export type Span = { start: number; end: number; id: string }
export type Segment = { text: string; start: number; ids: string[] }

/**
 * Range of one evidence quote in the answer, or null if it does not sit at its offsets. The
 * coach gives UTF-16 offsets into the exact text it stored (NFC, untrimmed), which is the text
 * the workspace sends and renders, so no searching: a quote elsewhere would mark the wrong words.
 */
export function locateEvidence(
  answer: string,
  { quote, start, end }: Evidence,
): { start: number; end: number } | null {
  return end > start && answer.slice(start, end) === quote ? { start, end } : null
}

export function evidenceSpans(
  answer: string,
  items: { id: string; evidence: Evidence[] }[],
): Span[] {
  return items.flatMap(({ id, evidence }) =>
    evidence.flatMap((quote) => {
      const range = locateEvidence(answer, quote)
      return range ? [{ ...range, id }] : []
    }),
  )
}

/** Splits text at every span boundary; each segment lists the ids whose spans cover it. */
export function segment(text: string, spans: Span[]): Segment[] {
  const cuts = new Set([0, text.length])
  for (const { start, end } of spans) {
    cuts.add(Math.max(0, Math.min(start, text.length)))
    cuts.add(Math.max(0, Math.min(end, text.length)))
  }
  const points = [...cuts].sort((a, b) => a - b)
  const segments: Segment[] = []
  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index]
    const end = points[index + 1]
    const ids = spans.filter((span) => span.start <= start && span.end >= end).map(({ id }) => id)
    segments.push({ text: text.slice(start, end), start, ids: [...new Set(ids)] })
  }
  return segments
}

/** A stretch of text: plain, or one mark whose parts keep the criteria each piece is evidence for. */
export type MarkRun = { start: number; marked: boolean; parts: Segment[] }

const bridgeable = /^[ \t]+$/

/**
 * Groups segments into runs so touching or overlapping quotes render as one mark, not several
 * marks with seams between them. A gap of only spaces between two quotes joins them too.
 */
export function markRuns(text: string, spans: Span[]): MarkRun[] {
  const segments = segment(text, spans)
  const runs: MarkRun[] = []
  segments.forEach((part, index) => {
    const covered = part.ids.length > 0
    const bridge =
      !covered &&
      bridgeable.test(part.text) &&
      segments[index - 1]?.ids.length > 0 &&
      segments[index + 1]?.ids.length > 0
    const marked = covered || bridge
    const last = runs.at(-1)
    if (last && last.marked === marked && marked) last.parts.push(part)
    else runs.push({ start: part.start, marked, parts: [part] })
  })
  return runs
}
