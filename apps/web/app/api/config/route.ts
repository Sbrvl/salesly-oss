import { getAccessToken, getAuth } from '@/lib/auth'
import { fetchCoachConfig } from '@/lib/coach'

/** The coach's public settings: model, voice support, estimated cost per attempt, daily limit. */
export async function GET() {
  const auth = await getAuth()
  if (!auth) return Response.json({ error: 'unauthorized' }, { status: 401 })
  const config = await fetchCoachConfig(await getAccessToken(auth))
  if (!config) return Response.json({ error: 'coach_unavailable' }, { status: 502 })
  return Response.json(config, { headers: { 'Cache-Control': 'private, max-age=60' } })
}
