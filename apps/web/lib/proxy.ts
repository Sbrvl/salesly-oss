/** Helpers for the routes that proxy the coach: bounded request bodies and our own error shape. */

/**
 * Reads a request body, counting bytes as they arrive; null once it passes `max`. Content-Length
 * is not trusted: a chunked upload has none, and a client can send more than it declared.
 */
export async function readLimited(
  body: ReadableStream<Uint8Array> | null,
  max: number,
): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!body) return new Uint8Array()
  const reader = body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > max) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}

export type ProxyErrorCode =
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'too_large'
  | 'unsupported_media'
  | 'invalid'
  | 'too_short'
  | 'rate_limit'
  | 'budget'
  | 'transcription_limit'
  | 'voice_disabled'
  | 'unavailable'
  | 'coach_unavailable'
  | 'profile_incomplete'
  | 'archived'
  | 'round_conflict'
  | 'round_abandoned'

export type ProxyError = { error: ProxyErrorCode; resets_at?: string }

const detailOf = (body: unknown): string => {
  const detail = (body as { detail?: unknown } | null)?.detail
  return typeof detail === 'string' ? detail : ''
}

/**
 * Our own status and body for a refused coach request. The coach's text never reaches the
 * browser; only a code and, for a limit, when it resets.
 */
export function coachError(
  status: number,
  body: unknown,
  kind: 'attempt' | 'transcription',
): { status: number; body: ProxyError } {
  const detail = detailOf(body)
  const fail = (code: ProxyErrorCode, as = status) => ({ status: as, body: { error: code } })
  switch (status) {
    case 401:
      return fail('unauthorized')
    case 403:
      return fail('forbidden')
    case 404:
      return fail('not_found')
    case 411:
    case 413:
      return fail('too_large', 413)
    case 415:
      return fail('unsupported_media')
    case 409:
      if (/profile/i.test(detail)) return fail('profile_incomplete')
      return fail(/abandoned/i.test(detail) ? 'round_abandoned' : 'round_conflict')
    case 422:
      if (/archived/i.test(detail)) return fail('archived')
      return fail(/\bwords?\b/i.test(detail) ? 'too_short' : 'invalid')
    case 429: {
      const resets = (body as { resets_at?: unknown } | null)?.resets_at
      const code: ProxyErrorCode = /everyone/i.test(detail)
        ? 'budget'
        : kind === 'transcription'
          ? 'transcription_limit'
          : 'rate_limit'
      return {
        status,
        body:
          typeof resets === 'string' && !Number.isNaN(Date.parse(resets))
            ? { error: code, resets_at: resets }
            : { error: code },
      }
    }
    case 503:
      return fail(
        kind === 'transcription' && /not enabled/i.test(detail) ? 'voice_disabled' : 'unavailable',
      )
    default:
      return fail('coach_unavailable', 502)
  }
}
