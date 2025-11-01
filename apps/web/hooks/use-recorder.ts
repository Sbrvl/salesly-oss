'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import {
  createRecorderController,
  MAX_RECORDING_SECONDS,
  type RecorderStatus,
} from '@/lib/recorder'

export { MAX_RECORDING_SECONDS, type RecorderStatus }

const mimeTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']

/**
 * Records one answer with MediaRecorder. The microphone is requested only when `start` is
 * called, never on page load. `level` (0-1) drives the meter; `seconds` the timer.
 * `onFinished` gets the audio whether the user stopped or the time limit did.
 */
export function useRecorder(onFinished: (audio: Blob | null) => void) {
  const [status, setStatus] = useState<RecorderStatus>('idle')
  const [seconds, setSeconds] = useState(0)
  const [level, setLevel] = useState(0)
  const finished = useEffectEvent(onFinished)
  const controller = useRef<ReturnType<typeof createRecorderController> | null>(null)

  useEffect(() => {
    const supported = typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
    const current = createRecorderController(
      {
        getUserMedia: () => navigator.mediaDevices.getUserMedia({ audio: true }),
        createRecorder: (stream) => {
          const mimeType = mimeTypes.find((type) => MediaRecorder.isTypeSupported(type))
          return new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
        },
        attach: (stream) => {
          const audio = new AudioContext()
          const analyser = audio.createAnalyser()
          analyser.fftSize = 512
          audio.createMediaStreamSource(stream).connect(analyser)
          const samples = new Uint8Array(analyser.fftSize)
          let frame = 0
          const meter = () => {
            analyser.getByteTimeDomainData(samples)
            const rms = Math.sqrt(
              samples.reduce((sum, v) => sum + ((v - 128) / 128) ** 2, 0) / samples.length,
            )
            setLevel(Math.min(1, rms * 4))
            frame = requestAnimationFrame(meter)
          }
          meter()
          return () => {
            cancelAnimationFrame(frame)
            void audio.close()
            setLevel(0)
          }
        },
      },
      { onStatus: setStatus, onSeconds: setSeconds, onFinished: (audio) => finished(audio) },
    )
    controller.current = supported ? current : null
    return () => current.dispose()
  }, [])

  function start() {
    if (!controller.current) setStatus('unsupported')
    else void controller.current.start()
  }

  return { status, seconds, level, start, stop: () => controller.current?.stop() }
}
