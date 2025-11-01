import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRecorderController, MAX_RECORDING_SECONDS, type RecorderDeps } from './recorder'

class FakeRecorder {
  state: 'inactive' | 'recording' = 'inactive'
  mimeType = 'audio/webm'
  private listeners = new Map<string, ((event: { data: Blob }) => void)[]>()
  addEventListener(type: string, listener: (event: { data: Blob }) => void) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener])
  }
  private emit(type: string, data = new Blob()) {
    for (const listener of this.listeners.get(type) ?? []) listener({ data })
  }
  start() {
    this.state = 'recording'
  }
  stop() {
    this.state = 'inactive'
    this.emit('dataavailable', new Blob(['audio']))
    this.emit('stop')
  }
}

function setup() {
  const track = { stop: vi.fn() }
  const stream = { getTracks: () => [track] } as unknown as MediaStream
  let grant!: (stream: MediaStream) => void
  const recorders: FakeRecorder[] = []
  const deps: RecorderDeps = {
    getUserMedia: () => new Promise((resolve) => (grant = resolve)),
    createRecorder: () => {
      const recorder = new FakeRecorder()
      recorders.push(recorder)
      return recorder as unknown as MediaRecorder
    },
    attach: () => () => {},
  }
  const events = { onStatus: vi.fn(), onSeconds: vi.fn(), onFinished: vi.fn() }
  const controller = createRecorderController(deps, events)
  return { controller, events, track, recorders, grant: () => grant(stream) }
}

describe('createRecorderController', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('hands over the audio when it stops itself at the limit, like a manual stop', async () => {
    const { controller, events, track, grant } = setup()
    const started = controller.start()
    grant()
    await started
    expect(events.onStatus).toHaveBeenLastCalledWith('recording')
    vi.advanceTimersByTime(MAX_RECORDING_SECONDS * 1000 + 500)
    expect(events.onFinished).toHaveBeenCalledOnce()
    expect(events.onFinished.mock.calls[0]![0]).toBeInstanceOf(Blob)
    expect(track.stop).toHaveBeenCalled()
    expect(events.onStatus).toHaveBeenLastCalledWith('idle')
  })

  it('hands over the audio on a manual stop', async () => {
    const { controller, events, grant } = setup()
    const started = controller.start()
    grant()
    await started
    controller.stop()
    expect(events.onFinished).toHaveBeenCalledOnce()
  })

  it('never records when stopped while the permission prompt is open', async () => {
    const { controller, events, track, recorders, grant } = setup()
    const started = controller.start()
    controller.stop()
    grant()
    await started
    expect(recorders).toHaveLength(0)
    expect(track.stop).toHaveBeenCalled()
    expect(events.onFinished).not.toHaveBeenCalled()
    expect(events.onStatus).toHaveBeenLastCalledWith('idle')
  })

  it('releases the microphone when disposed while the prompt is open', async () => {
    const { controller, track, recorders, grant } = setup()
    const started = controller.start()
    controller.dispose()
    grant()
    await started
    expect(recorders).toHaveLength(0)
    expect(track.stop).toHaveBeenCalled()
  })

  it('drops the recording when disposed mid-recording', async () => {
    const { controller, events, track, grant } = setup()
    const started = controller.start()
    grant()
    await started
    controller.dispose()
    expect(track.stop).toHaveBeenCalled()
    expect(events.onFinished).not.toHaveBeenCalled()
  })
})
