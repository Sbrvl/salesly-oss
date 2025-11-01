export type RecorderStatus = 'idle' | 'requesting' | 'recording' | 'denied' | 'unsupported'

// The coach accepts at most 180 seconds of audio.
export const MAX_RECORDING_SECONDS = 180

export type RecorderDeps = {
  getUserMedia: () => Promise<MediaStream>
  createRecorder: (stream: MediaStream) => MediaRecorder
  /** Starts anything that reads the live stream (the level meter); returns its cleanup. */
  attach: (stream: MediaStream) => () => void
}

export type RecorderEvents = {
  onStatus: (status: RecorderStatus) => void
  onSeconds: (seconds: number) => void
  /** Called once per recording that ends by stop() or by the time limit, never on dispose(). */
  onFinished: (audio: Blob | null) => void
}

type Session = {
  recorder: MediaRecorder
  stream: MediaStream
  chunks: Blob[]
  timer: ReturnType<typeof setInterval>
  detach: () => void
}

const release = (stream: MediaStream) => stream.getTracks().forEach((track) => track.stop())

/**
 * One recording at a time, outside React so it can be tested. A stop or dispose that arrives
 * while the permission prompt is open wins: the stream is released as soon as it arrives.
 */
export function createRecorderController(deps: RecorderDeps, events: RecorderEvents) {
  let session: Session | null = null
  let pending = false
  let cancelled = false
  let disposed = false

  function teardown(current: Session) {
    clearInterval(current.timer)
    current.detach()
    release(current.stream)
    session = null
  }

  async function start() {
    if (session || pending) return
    pending = true
    cancelled = false
    events.onStatus('requesting')
    let stream: MediaStream
    try {
      stream = await deps.getUserMedia()
    } catch {
      pending = false
      events.onStatus(cancelled ? 'idle' : 'denied')
      return
    }
    pending = false
    if (cancelled) {
      release(stream)
      events.onStatus('idle')
      return
    }
    const recorder = deps.createRecorder(stream)
    const chunks: Blob[] = []
    recorder.addEventListener('dataavailable', (event) => {
      if (event.data.size) chunks.push(event.data)
    })
    const startedAt = Date.now()
    const timer = setInterval(() => {
      const elapsed = (Date.now() - startedAt) / 1000
      events.onSeconds(Math.floor(elapsed))
      if (elapsed >= MAX_RECORDING_SECONDS) stop()
    }, 250)
    session = { recorder, stream, chunks, timer, detach: deps.attach(stream) }
    recorder.start(1000)
    events.onSeconds(0)
    events.onStatus('recording')
  }

  function stop() {
    if (pending) {
      cancelled = true
      return
    }
    const current = session
    if (!current || current.recorder.state === 'inactive') return
    current.recorder.addEventListener(
      'stop',
      () => {
        const type = current.recorder.mimeType || 'audio/webm'
        teardown(current)
        if (disposed) return
        events.onStatus('idle')
        events.onFinished(current.chunks.length ? new Blob(current.chunks, { type }) : null)
      },
      { once: true },
    )
    current.recorder.stop()
  }

  /** Leaving: release the microphone and drop any recording in progress. */
  function dispose() {
    disposed = true
    if (pending) cancelled = true
    const current = session
    if (!current) return
    teardown(current)
    if (current.recorder.state !== 'inactive') current.recorder.stop()
  }

  return { start, stop, dispose }
}
