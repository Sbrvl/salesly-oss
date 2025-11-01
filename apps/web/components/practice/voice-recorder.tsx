'use client'

import { MicIcon, SquareIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { MAX_RECORDING_SECONDS, useRecorder } from '@/hooks/use-recorder'
import type { Transcription } from '@/lib/speech'
import { transcribe } from '@/lib/transcribe'
import { LevelMeter } from './level-meter'

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

const statusNotes = {
  denied: 'The microphone is blocked. Allow it in your browser’s site settings, or answer by text.',
  unsupported: 'This browser cannot record audio. Answer by text instead.',
} as const

/** Record, stop, transcribe. Space held while the recorder has focus records while it is down. */
export function VoiceRecorder({ onTranscript }: { onTranscript: (result: Transcription) => void }) {
  const { status, seconds, level, start, stop } = useRecorder((audio) => {
    if (!audio) return
    setLastRecording(audio)
    void send(audio)
  })
  const [phase, setPhase] = useState<'ready' | 'transcribing'>('ready')
  const [error, setError] = useState<string | null>(null)
  const [lastRecording, setLastRecording] = useState<Blob | null>(null)
  const heldBySpace = useRef(false)
  const card = useRef<HTMLDivElement>(null)

  // Focus lands here when voice mode opens, so holding Space works without a click.
  useEffect(() => card.current?.focus(), [])

  async function send(audio: Blob) {
    setPhase('transcribing')
    setError(null)
    const result = await transcribe(audio)
    setPhase('ready')
    if (result.ok) onTranscript(result.data)
    else setError(result.message)
  }

  // Only when the card itself has focus: Space on its buttons clicks them, elsewhere it scrolls.
  function onKey(event: React.KeyboardEvent) {
    if (event.code !== 'Space' || event.target !== card.current) return
    event.preventDefault()
    if (event.type === 'keydown' && !event.repeat && status === 'idle' && phase === 'ready') {
      heldBySpace.current = true
      start()
    }
    if (event.type === 'keyup' && heldBySpace.current) {
      heldBySpace.current = false
      stop()
    }
  }

  const recording = status === 'recording'
  return (
    <div
      ref={card}
      tabIndex={-1}
      aria-label="Voice answer. Hold Space to record."
      role="group"
      onKeyDown={onKey}
      onKeyUp={onKey}
      onBlur={() => {
        if (heldBySpace.current) {
          heldBySpace.current = false
          stop()
        }
      }}
      className="bg-surface border-border grid min-h-48 place-items-center gap-4 rounded-lg border p-6 text-center outline-none"
    >
      {recording ? (
        <>
          <div className="flex items-center gap-3" role="timer" aria-live="off">
            <span
              aria-hidden
              className="bg-danger size-2 animate-pulse rounded-full motion-reduce:animate-none"
            />
            <span className="text-h2 text-fg font-mono tabular-nums">{clock(seconds)}</span>
            <LevelMeter level={level} />
          </div>
          <p className="text-small text-muted">
            Recording · stops by itself at {clock(MAX_RECORDING_SECONDS)}
          </p>
          <Button onClick={stop} variant="secondary">
            <SquareIcon aria-hidden /> Stop and transcribe
          </Button>
        </>
      ) : phase === 'transcribing' ? (
        <p role="status" className="text-small text-muted">
          Transcribing your answer…
        </p>
      ) : (
        <>
          <Button size="lg" onClick={start} disabled={status === 'requesting'}>
            <MicIcon aria-hidden />
            {status === 'requesting' ? 'Waiting for the microphone…' : 'Start recording'}
          </Button>
          <p className="text-small text-muted inline-flex items-center gap-1.5">
            or hold <Kbd>Space</Kbd> to talk. You can edit the transcript before it is graded.
          </p>
        </>
      )}
      {(status === 'denied' || status === 'unsupported') && (
        <p role="alert" className="text-small text-fg max-w-[44ch]">
          {statusNotes[status]}
        </p>
      )}
      {error && (
        <div role="alert" className="grid grid-cols-1 justify-items-center gap-2">
          <p className="text-small text-fg max-w-[44ch]">{error}</p>
          {lastRecording && (
            <Button size="sm" variant="secondary" onClick={() => void send(lastRecording)}>
              Retry transcription
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
