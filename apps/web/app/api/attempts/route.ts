import { z } from 'zod'
import { getAccessToken, getAuth } from '@/lib/auth'
import { coachUrl } from '@/lib/coach'
import { isSameOrigin } from '@/lib/navigation'
import { coachError, readLimited } from '@/lib/proxy'
import { attemptRequestSchema, MAX_ANSWER_CHARS, wordsNeeded } from '@/lib/schemas'

// A full answer and prompt in UTF-8 with JSON escaping fits well inside this.
const MAX_BODY_BYTES = MAX_ANSWER_CHARS * 6 + 16 * 1024
const decoder = new TextDecoder()

/** Starts a graded attempt: validates the body, then streams the coach's SSE response straight through. */
export async function POST(request: Request) {
  if (!isSameOrigin(request.headers.get('origin'), request.headers.get('host'))) {
    return Response.json({ error: 'forbidden' }, { status: 403 })
  }
  const auth = await getAuth()
  const token = auth && (await getAccessToken(auth))
  if (!token) return Response.json({ error: 'unauthorized' }, { status: 401 })

  const raw = await readLimited(request.body, MAX_BODY_BYTES).catch(() => null)
  if (!raw) return Response.json({ error: 'too_large' }, { status: 413 })
  let json: unknown = null
  try {
    json = JSON.parse(decoder.decode(raw))
  } catch {}
  const body = attemptRequestSchema.safeParse(json)
  if (!body.success) {
    return Response.json(
      { error: 'invalid_body', fields: z.flattenError(body.error).fieldErrors },
      { status: 400 },
    )
  }

  if (wordsNeeded(body.data.answer) > 0) {
    return Response.json({ error: 'too_short' }, { status: 422 })
  }

  let upstream: Response
  try {
    upstream = await fetch(coachUrl('/v1/attempts'), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify(body.data),
      // Closing the tab aborts the request, which cancels the coach's model calls.
      signal: request.signal,
      cache: 'no-store',
    })
  } catch {
    return Response.json({ error: 'coach_unavailable' }, { status: 502 })
  }

  if (!upstream.ok || !upstream.body) {
    const refused = coachError(
      upstream.ok ? 502 : upstream.status,
      await upstream.json().catch(() => null),
      'attempt',
    )
    return Response.json(refused.body, { status: refused.status })
  }
  return new Response(upstream.body, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    },
  })
}
