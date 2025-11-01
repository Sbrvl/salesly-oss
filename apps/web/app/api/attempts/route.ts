import { z } from 'zod'
import { getAccessToken, getAuth } from '@/lib/auth'
import { coachUrl } from '@/lib/coach'
import { isSameOrigin } from '@/lib/navigation'
import { attemptRequestSchema } from '@/lib/schemas'

/** Starts a graded attempt: validates the body, then streams the coach's SSE response straight through. */
export async function POST(request: Request) {
  if (!isSameOrigin(request.headers.get('origin'), request.headers.get('host'))) {
    return Response.json({ error: 'forbidden' }, { status: 403 })
  }
  const auth = await getAuth()
  const token = auth && (await getAccessToken(auth))
  if (!token) return Response.json({ error: 'unauthorized' }, { status: 401 })

  const body = attemptRequestSchema.safeParse(await request.json().catch(() => null))
  if (!body.success) {
    return Response.json(
      { error: 'invalid_body', fields: z.flattenError(body.error).fieldErrors },
      { status: 400 },
    )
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
    return new Response(upstream.body, {
      status: upstream.ok ? 502 : upstream.status,
      headers: { 'Content-Type': upstream.headers.get('Content-Type') ?? 'application/json' },
    })
  }
  return new Response(upstream.body, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    },
  })
}
