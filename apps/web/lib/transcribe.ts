import { localTime } from './feedback/errors'
import { transcriptionSchema, type Transcription } from './speech'

export type TranscribeResult = { ok: true; data: Transcription } | { ok: false; message: string }

const messages: Record<number, string> = {
  401: 'Your session has ended. Sign in again, then record once more.',
  409: 'Finish setting up your profile before recording answers.',
  413: 'That recording is too large. Keep answers under three minutes.',
  415: 'Your browser recorded a format the coach cannot read. Try answering by text.',
  422: 'That recording was empty or longer than three minutes.',
}

/** What the user can do about a refused transcription, from the proxy's `{error, resets_at}`. */
export function transcriptionError(
  status: number,
  body: { error?: string; resets_at?: string } | null,
  now = new Date(),
): string {
  if (status === 429) {
    const again = body?.resets_at
      ? ` You can record again at ${localTime(body.resets_at, now)}.`
      : ' The limit resets within 24 hours.'
    return `You have used today’s transcriptions.${again} You can still answer by text.`
  }
  if (status === 503) {
    return body?.error === 'voice_disabled'
      ? 'Voice answers are turned off on this server.'
      : 'The coach is not reachable. Your recording is kept; retry in a moment.'
  }
  return messages[status] ?? 'Transcription failed. Your recording is kept; retry.'
}

/** Sends a recording through the web app to the coach's speech-to-text. */
export async function transcribe(audio: Blob, signal?: AbortSignal): Promise<TranscribeResult> {
  const body = new FormData()
  body.set('audio', audio, 'answer')
  try {
    const response = await fetch('/api/transcriptions', { method: 'POST', body, signal })
    if (!response.ok) {
      const refused = await response.json().catch(() => null)
      return { ok: false, message: transcriptionError(response.status, refused) }
    }
    const parsed = transcriptionSchema.safeParse(await response.json())
    return parsed.success
      ? { ok: true, data: parsed.data }
      : { ok: false, message: 'The transcript came back in an unexpected shape. Retry.' }
  } catch {
    return { ok: false, message: 'The connection dropped while transcribing. Retry.' }
  }
}
