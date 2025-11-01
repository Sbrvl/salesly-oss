import { getAccessToken, getAuth } from '@/lib/auth'
import { getProfile } from '@/lib/data/profile'
import { coachUrl } from '@/lib/coach'
import { isSameOrigin } from '@/lib/navigation'
import { coachError, readLimited } from '@/lib/proxy'
import { isPersonalised } from '@/lib/schemas'

// The coach's own limit; checked here too so oversized uploads stop before leaving the server.
const MAX_AUDIO_BYTES = 10 * 1024 * 1024

/** Forwards a recorded answer to the coach for speech-to-text. Audio is never stored. */
export async function POST(request: Request) {
  if (!isSameOrigin(request.headers.get('origin'), request.headers.get('host'))) {
    return Response.json({ error: 'forbidden' }, { status: 403 })
  }
  const auth = await getAuth()
  const token = auth && (await getAccessToken(auth))
  if (!token) return Response.json({ error: 'unauthorized' }, { status: 401 })
  // Speech-to-text minutes are for personalised practice only, like the coach's own 409.
  if (!isPersonalised(await getProfile())) {
    return Response.json({ error: 'profile_incomplete' }, { status: 409 })
  }

  // Counted while reading, so a chunked upload or a wrong Content-Length cannot get past it.
  const raw = await readLimited(request.body, MAX_AUDIO_BYTES + 64 * 1024).catch(() => null)
  if (!raw) return Response.json({ error: 'too_large' }, { status: 413 })
  const form = await new Response(raw, {
    headers: { 'Content-Type': request.headers.get('content-type') ?? '' },
  })
    .formData()
    .catch(() => null)
  const audio = form?.get('audio')
  if (!(audio instanceof Blob) || audio.size === 0) {
    return Response.json({ error: 'invalid_body' }, { status: 422 })
  }
  if (audio.size > MAX_AUDIO_BYTES) return Response.json({ error: 'too_large' }, { status: 413 })

  const body = new FormData()
  body.set('audio', audio, 'answer')
  try {
    const upstream = await fetch(coachUrl('/v1/transcriptions'), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body,
      signal: request.signal,
      cache: 'no-store',
    })
    if (upstream.ok) {
      return new Response(upstream.body, {
        headers: { 'Content-Type': 'application/json' },
      })
    }
    const refused = coachError(
      upstream.status,
      await upstream.json().catch(() => null),
      'transcription',
    )
    return Response.json(refused.body, { status: refused.status })
  } catch {
    return Response.json({ error: 'coach_unavailable' }, { status: 502 })
  }
}
