import { describe, expect, it } from 'vitest'
import { localTime } from './feedback/errors'
import { transcriptionError } from './transcribe'

describe('transcriptionError', () => {
  const now = new Date('2026-12-19T12:00:00Z')

  it('says when the transcription limit resets', () => {
    const resets_at = '2026-12-19T18:00:00Z'
    expect(transcriptionError(429, { error: 'transcription_limit', resets_at }, now)).toContain(
      `record again at ${localTime(resets_at, now)}`,
    )
  })

  it('asks for a finished profile before spending transcription minutes', () => {
    expect(transcriptionError(409, { error: 'profile_incomplete' })).toMatch(/profile/)
  })

  it('tells voice being off from the coach being down', () => {
    expect(transcriptionError(503, { error: 'voice_disabled' })).toMatch(/turned off/)
    expect(transcriptionError(503, { error: 'unavailable' })).toMatch(/not reachable/)
  })
})
