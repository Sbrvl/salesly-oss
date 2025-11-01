"use client"

import { useState, useEffect, useRef } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Mic, MicOff, Square, Play } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { FeedbackConsole } from "./feedback-console"
import type { SimulationState } from "./sales-trainer"

interface VoiceIDEProps {
  simulationState: SimulationState
  setSimulationState: (state: SimulationState) => void
  readingTime?: number
  problemId?: string
  personalizedScenario?: string
  personalizedQuestion?: string
  onEvaluationComplete?: (score: number) => void
}

export function VoiceIDE({ simulationState, setSimulationState, readingTime, problemId, personalizedScenario, personalizedQuestion, onEvaluationComplete }: VoiceIDEProps) {
  const [micEnabled, setMicEnabled] = useState(true)
  const [timer, setTimer] = useState(0)
  const [readingCountdown, setReadingCountdown] = useState<number | null>(null)
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [evaluationData, setEvaluationData] = useState<any>(null)
  const [isEvaluating, setIsEvaluating] = useState(false)
  const [evaluationError, setEvaluationError] = useState<string | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<BlobPart[]>([])
  const streamRef = useRef<MediaStream | null>(null)

  // Initialize reading countdown when entering reading state
  useEffect(() => {
    if (simulationState === "reading" && readingTime) {
      setReadingCountdown(readingTime)
    } else if (simulationState !== "reading") {
      setReadingCountdown(null)
    }
  }, [simulationState, readingTime])

  // Reading countdown timer
  useEffect(() => {
    let interval: NodeJS.Timeout
    if (simulationState === "reading" && readingCountdown !== null && readingCountdown > 0) {
      interval = setInterval(() => {
        setReadingCountdown((prev) => {
          if (prev === null || prev <= 1) {
            return 0
          }
          return prev - 1
        })
      }, 1000)
    }
    return () => clearInterval(interval)
  }, [simulationState, readingCountdown])

  // Auto-start recording when countdown reaches 0
  useEffect(() => {
    if (simulationState === "reading" && readingCountdown === 0) {
      setTimer(0)
      setReadingCountdown(null)
      setSimulationState("recording")
    }
  }, [readingCountdown, simulationState])

  // Timer logic for recording
  useEffect(() => {
    let interval: NodeJS.Timeout
    if (simulationState === "recording") {
      interval = setInterval(() => {
        setTimer((t) => t + 1)
      }, 1000)
    }
    return () => clearInterval(interval)
  }, [simulationState])

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`
  }

  // Cleanup audio URL and stream on unmount or state change
  useEffect(() => {
    return () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl)
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
      }
    }
  }, [audioUrl])

  const handleStartRecording = async () => {
    try {
      setTimer(0)
      setReadingCountdown(null)
      audioChunksRef.current = []

      // Mark problem as attempted when recording starts
      if (problemId) {
        fetch('/api/problems/attempt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ problemId }),
        }).catch((err) => {
          console.error('Error marking problem as attempted:', err)
          // Continue anyway - not critical
        })
      }

      // Request microphone access
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream

      // Create MediaRecorder
      const mediaRecorder = new MediaRecorder(stream)
      mediaRecorderRef.current = mediaRecorder

      // Collect audio chunks
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data)
        }
      }

      // Handle recording stop
      mediaRecorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
        const url = URL.createObjectURL(blob)
        setAudioBlob(blob)
        setAudioUrl(url)
        
        // Stop all tracks
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop())
          streamRef.current = null
        }
      }

      // Start recording
      mediaRecorder.start()
      setSimulationState("recording")
    } catch (error) {
      console.error('Error starting recording:', error)
      alert('Failed to access microphone. Please check your permissions.')
    }
  }

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop()
    }
    setSimulationState("review")
  }

  const handleEvaluate = async () => {
    if (!audioBlob) {
      console.error('No audio blob available')
      return
    }

    setIsEvaluating(true)
    setEvaluationError(null)

    try {
      console.log('Starting evaluation...', { problemId, audioSize: audioBlob.size })
      
      // Prepare FormData
      const formData = new FormData()
      formData.append('audio', audioBlob, 'recording.webm')
      if (problemId) {
        formData.append('problemId', problemId)
      }
      if (personalizedScenario) {
        formData.append('personalizedScenario', personalizedScenario)
      }
      if (personalizedQuestion) {
        formData.append('personalizedQuestion', personalizedQuestion)
      }

      // Call evaluation API
      const response = await fetch('/api/problems/evaluate', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        const errorMessage = errorData.error || errorData.details || 'Failed to evaluate recording'
        console.error('Evaluation API error:', errorMessage, errorData)
        setEvaluationError(errorMessage)
        throw new Error(errorMessage)
      }

      const data = await response.json()
      console.log('Evaluation completed:', data)
      setEvaluationData(data)
      setSimulationState("feedback")
      
      // Notify parent of evaluation completion with score
      if (onEvaluationComplete && data.overallScore !== undefined) {
        onEvaluationComplete(data.overallScore)
      }
    } catch (error) {
      console.error('Error evaluating recording:', error)
      setEvaluationError(error instanceof Error ? error.message : 'An unexpected error occurred')
      // Don't transition to feedback if evaluation failed completely
      // Keep user in review state so they can try again
    } finally {
      setIsEvaluating(false)
    }
  }

  const handleReset = () => {
    setTimer(0)
    setAudioBlob(null)
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl)
      setAudioUrl(null)
    }
    setEvaluationData(null)
    audioChunksRef.current = []
    setSimulationState("idle")
  }

  return (
    <div className="flex w-1/2 flex-col bg-background">
      {/* IDE Header */}
      <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-3">
        <h2 className="text-sm font-medium text-zinc-400">Voice IDE</h2>
        <div className="flex items-center gap-2">
          <Switch
            id="mic-toggle"
            checked={micEnabled}
            onCheckedChange={setMicEnabled}
            className="data-[state=checked]:bg-emerald-500"
          />
          <Label htmlFor="mic-toggle" className="text-sm text-zinc-400">
            Microphone Input
          </Label>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col">
        <AnimatePresence mode="wait">
          {simulationState === "idle" && (
            <IdleState key="idle" micEnabled={micEnabled} onStart={handleStartRecording} />
          )}
          {simulationState === "reading" && readingCountdown !== null && (
            <ReadingState key="reading" countdown={readingCountdown} micEnabled={micEnabled} onStart={handleStartRecording} />
          )}
          {simulationState === "recording" && (
            <RecordingState key="recording" timer={formatTime(timer)} onStop={handleStopRecording} />
          )}
          {simulationState === "review" && audioUrl && (
            <ReviewState 
              key="review" 
              audioUrl={audioUrl} 
              onEvaluate={handleEvaluate}
              isEvaluating={isEvaluating}
              error={evaluationError}
            />
          )}
          {simulationState === "feedback" && (
            <FeedbackConsole key="feedback" onReset={handleReset} evaluationData={evaluationData} />
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

function IdleState({
  micEnabled,
  onStart,
}: {
  micEnabled: boolean
  onStart: () => void
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="flex flex-1 flex-col items-center justify-center p-8"
    >
      <div className="mb-8 text-center">
        <h3 className="mb-2 text-xl font-semibold text-zinc-100">Start Simulation</h3>
        <p className="text-sm text-zinc-500">Click the microphone to begin your sales pitch</p>
      </div>

      {/* Microphone Button */}
      <motion.button
        onClick={onStart}
        disabled={!micEnabled}
        className="group relative mb-8"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        {/* Outer Ring */}
        <div className="absolute inset-0 rounded-full bg-red-500/20 animate-ping" />
        <div className="absolute -inset-3 rounded-full border-2 border-red-500/30" />
        <div className="absolute -inset-6 rounded-full border border-red-500/20" />

        {/* Main Button */}
        <div
          className={`relative flex h-24 w-24 items-center justify-center rounded-full transition-all duration-300 ${
            micEnabled
              ? "bg-gradient-to-br from-red-500 to-red-600 shadow-lg shadow-red-500/30"
              : "bg-zinc-700 cursor-not-allowed"
          }`}
        >
          {micEnabled ? <Mic className="h-10 w-10 text-white" /> : <MicOff className="h-10 w-10 text-zinc-400" />}
        </div>
      </motion.button>

      {/* Timer Display */}
      <div className="rounded-lg border border-zinc-800 bg-card px-6 py-2">
        <span className="font-mono text-2xl text-zinc-400">00:00</span>
      </div>
    </motion.div>
  )
}

function ReadingState({
  countdown,
  micEnabled,
  onStart,
}: {
  countdown: number
  micEnabled: boolean
  onStart: () => void
}) {
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="flex flex-1 flex-col items-center justify-center p-8"
    >
      <div className="mb-8 text-center">
        <h3 className="mb-2 text-xl font-semibold text-amber-400">Reading Time</h3>
        <p className="text-sm text-zinc-500">
          Read the scenario and objection. Recording will start automatically in {formatTime(countdown)}
        </p>
      </div>

      {/* Microphone Button */}
      <motion.button
        onClick={onStart}
        disabled={!micEnabled}
        className="group relative mb-8"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        {/* Outer Ring */}
        <div className="absolute inset-0 rounded-full bg-red-500/20 animate-ping" />
        <div className="absolute -inset-3 rounded-full border-2 border-red-500/30" />
        <div className="absolute -inset-6 rounded-full border border-red-500/20" />

        {/* Main Button */}
        <div
          className={`relative flex h-24 w-24 items-center justify-center rounded-full transition-all duration-300 ${
            micEnabled
              ? "bg-gradient-to-br from-red-500 to-red-600 shadow-lg shadow-red-500/30"
              : "bg-zinc-700 cursor-not-allowed"
          }`}
        >
          {micEnabled ? <Mic className="h-10 w-10 text-white" /> : <MicOff className="h-10 w-10 text-zinc-400" />}
        </div>
      </motion.button>

      {/* Countdown Timer Display */}
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-6 py-2">
        <span className="font-mono text-2xl text-amber-400">{formatTime(countdown)}</span>
      </div>
    </motion.div>
  )
}

function RecordingState({
  timer,
  onStop,
}: {
  timer: string
  onStop: () => void
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="flex flex-1 flex-col items-center justify-center p-8"
    >
      <div className="mb-8 text-center">
        <h3 className="mb-2 text-xl font-semibold text-red-400">Recording in Progress</h3>
        <p className="text-sm text-zinc-500">Respond to the prospect's objection</p>
      </div>

      {/* Waveform Visualization */}
      <div className="mb-8 flex h-24 items-center justify-center gap-1">
        {Array.from({ length: 40 }).map((_, i) => (
          <motion.div
            key={i}
            className="w-1 rounded-full bg-gradient-to-t from-red-500 to-red-400"
            animate={{
              height: [Math.random() * 40 + 10, Math.random() * 80 + 20, Math.random() * 40 + 10],
            }}
            transition={{
              duration: 0.5,
              repeat: Number.POSITIVE_INFINITY,
              repeatType: "reverse",
              delay: i * 0.02,
            }}
          />
        ))}
      </div>

      {/* Timer */}
      <div className="mb-8 rounded-lg border border-red-500/30 bg-red-500/10 px-6 py-2">
        <span className="font-mono text-2xl text-red-400">{timer}</span>
      </div>

      {/* Stop Button */}
      <Button
        onClick={onStop}
        variant="outline"
        size="lg"
        className="border-red-500/50 bg-red-500/10 text-red-400 hover:bg-red-500/20"
      >
        <Square className="mr-2 h-4 w-4 fill-current" />
        Stop Recording
      </Button>
    </motion.div>
  )
}

function ReviewState({
  audioUrl,
  onEvaluate,
  isEvaluating,
  error,
}: {
  audioUrl: string
  onEvaluate: () => void
  isEvaluating: boolean
  error: string | null
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="flex flex-1 flex-col items-center justify-center p-8"
    >
      <div className="mb-8 text-center">
        <h3 className="mb-2 text-xl font-semibold text-blue-400">Review Your Recording</h3>
        <p className="text-sm text-zinc-500">
          {isEvaluating ? 'Evaluating your response...' : 'Listen to your response before evaluation'}
        </p>
      </div>

      {/* Audio Player */}
      <div className="mb-8 w-full max-w-md">
        <audio src={audioUrl} controls className="w-full rounded-lg" />
      </div>

      {/* Error Message */}
      {error && (
        <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          {error}
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex gap-4">
        <Button
          onClick={onEvaluate}
          size="lg"
          disabled={isEvaluating}
          className="bg-emerald-500 text-white hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isEvaluating ? (
            <>
              <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              Evaluating...
            </>
          ) : (
            <>
              <Play className="mr-2 h-4 w-4" />
              Evaluate
            </>
          )}
        </Button>
      </div>
    </motion.div>
  )
}
