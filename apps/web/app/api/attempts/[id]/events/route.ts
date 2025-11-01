import { z } from 'zod'
import { getAccessToken, getAuth } from '@/lib/auth'
import { coachUrl } from '@/lib/coach'
import { coachError } from '@/lib/proxy'

/**
 * Picks up a grading that is still running (or just finished) after a reload: the coach replays
 * the stored events, then follows the live ones. Only the owner's token finds the attempt.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) return Response.json({ error: 'not_found' }, { status: 404 })
  const auth = await getAuth()
  const token = auth && (await getAccessToken(auth))
  if (!token) return Response.json({ error: 'unauthorized' }, { status: 401 })

  let upstream: Response
  try {
    upstream = await fetch(coachUrl(`/v1/attempts/${id}/events`), {
      headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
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
