import { coachEventSchema, type CoachEvent } from './events'

export type RawEvent = { event: string; data: string }

/**
 * Incremental Server-Sent Events parser: feed it decoded text chunks in order, get back the
 * events completed so far. Follows the WHATWG field rules this stream uses (event, data, comments).
 */
export function createSseParser(): (chunk: string) => RawEvent[] {
  let buffer = ''
  return (chunk) => {
    buffer += chunk
    const blocks = buffer.replace(/\r\n?/g, '\n').split('\n\n')
    buffer = blocks.pop() ?? ''
    return blocks.flatMap((block) => {
      let event = 'message'
      const data: string[] = []
      for (const line of block.split('\n')) {
        if (!line || line.startsWith(':')) continue
        const colon = line.indexOf(':')
        const field = colon === -1 ? line : line.slice(0, colon)
        const value = colon === -1 ? '' : line.slice(colon + 1).replace(/^ /, '')
        if (field === 'event') event = value
        if (field === 'data') data.push(value)
      }
      return data.length ? [{ event, data: data.join('\n') }] : []
    })
  }
}

/** A typed coach event, or null for anything unknown or malformed (ignored, never fatal). */
export function toCoachEvent(raw: RawEvent): CoachEvent | null {
  try {
    const parsed = coachEventSchema.safeParse({ event: raw.event, data: JSON.parse(raw.data) })
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}
