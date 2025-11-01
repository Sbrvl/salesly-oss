"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { ArrowLeft, ArrowRight, Trophy, Target, CheckCircle, XCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ProblemPanel } from "@/components/problem-panel"
import { VoiceIDE } from "@/components/voice-ide"
import type { SimulationState, Problem } from "@/components/sales-trainer"

export interface ChallengeResult {
  problemId: string
  problemTitle: string
  difficulty: string
  score: number
}

interface ChallengeWorkspaceProps {
  problems: Problem[]
  onBack: () => void
  onComplete: (results: ChallengeResult[]) => void
}

export function ChallengeWorkspace({ problems, onBack, onComplete }: ChallengeWorkspaceProps) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [simulationState, setSimulationState] = useState<SimulationState>("idle")
  const [results, setResults] = useState<ChallengeResult[]>([])
  const [showTransition, setShowTransition] = useState(false)
  const [lastScore, setLastScore] = useState<number | null>(null)
  const [isComplete, setIsComplete] = useState(false)

  const currentProblem = problems[currentIndex]
  const totalProblems = problems.length
  const progress = ((currentIndex) / totalProblems) * 100

  // Listen for feedback state to capture the score
  useEffect(() => {
    if (simulationState === "feedback") {
      // The score will be captured from the evaluation
      // For now we'll set a placeholder - the actual score comes from VoiceIDE's evaluationData
    }
  }, [simulationState])

  const handleProblemComplete = (score: number) => {
    const result: ChallengeResult = {
      problemId: currentProblem.id,
      problemTitle: currentProblem.title,
      difficulty: currentProblem.difficulty,
      score,
    }
    
    const newResults = [...results, result]
    setResults(newResults)
    setLastScore(score)
    setShowTransition(true)
  }

  const handleNextProblem = () => {
    if (currentIndex < totalProblems - 1) {
      setCurrentIndex(currentIndex + 1)
      setSimulationState("idle")
      setShowTransition(false)
      setLastScore(null)
    } else {
      // Challenge complete
      setIsComplete(true)
      onComplete(results)
    }
  }

  const getScoreColor = (score: number) => {
    if (score >= 81) return "text-emerald-400"
    if (score >= 61) return "text-blue-400"
    if (score >= 41) return "text-amber-400"
    if (score >= 21) return "text-orange-400"
    return "text-red-400"
  }

  const getScoreLabel = (score: number) => {
    if (score >= 81) return "Great!"
    if (score >= 61) return "Good"
    if (score >= 41) return "Average"
    if (score >= 21) return "Poor"
    return "Needs Work"
  }

  // Challenge Complete Summary Screen
  if (isComplete) {
    const totalScore = results.reduce((sum, r) => sum + r.score, 0)
    const averageScore = Math.round(totalScore / results.length)

    return (
      <div className="flex h-full flex-col bg-[#09090b]">
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-3">
          <Button
            onClick={onBack}
            variant="ghost"
            size="sm"
            className="text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Dashboard
          </Button>
        </div>

        <div className="flex flex-1 items-center justify-center p-8">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="max-w-lg text-center"
          >
            <div className="mb-6 inline-flex h-20 w-20 items-center justify-center rounded-full bg-amber-500/20">
              <Trophy className="h-10 w-10 text-amber-400" />
            </div>
            
            <h1 className="mb-2 text-3xl font-bold text-zinc-100">Challenge Complete!</h1>
            <p className="mb-8 text-zinc-400">You've completed all {totalProblems} problems</p>

            {/* Overall Score */}
            <div className="mb-8 rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
              <p className="mb-2 text-sm text-zinc-500">Average Score</p>
              <p className={`text-5xl font-bold ${getScoreColor(averageScore)}`}>{averageScore}</p>
              <p className={`mt-1 text-lg ${getScoreColor(averageScore)}`}>{getScoreLabel(averageScore)}</p>
            </div>

            {/* Individual Results */}
            <div className="mb-8 space-y-3">
              {results.map((result, index) => (
                <motion.div
                  key={result.problemId}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/50 p-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-800 text-sm font-medium text-zinc-300">
                      {index + 1}
                    </div>
                    <div className="text-left">
                      <p className="text-sm font-medium text-zinc-200">{result.problemTitle}</p>
                      <Badge
                        className={
                          result.difficulty === "Easy"
                            ? "bg-emerald-500/20 text-emerald-400 text-xs"
                            : result.difficulty === "Medium"
                              ? "bg-amber-500/20 text-amber-400 text-xs"
                              : "bg-red-500/20 text-red-400 text-xs"
                        }
                      >
                        {result.difficulty}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {result.score >= 60 ? (
                      <CheckCircle className="h-5 w-5 text-emerald-400" />
                    ) : (
                      <XCircle className="h-5 w-5 text-red-400" />
                    )}
                    <span className={`text-lg font-semibold ${getScoreColor(result.score)}`}>
                      {result.score}
                    </span>
                  </div>
                </motion.div>
              ))}
            </div>

            <Button onClick={onBack} size="lg" className="bg-blue-600 hover:bg-blue-500">
              Return to Dashboard
            </Button>
          </motion.div>
        </div>
      </div>
    )
  }

  // Transition Screen between problems
  if (showTransition && lastScore !== null) {
    const isLastProblem = currentIndex === totalProblems - 1

    return (
      <div className="flex h-full flex-col bg-[#09090b]">
        {/* Progress Bar */}
        <div className="border-b border-zinc-800 px-6 py-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-zinc-400">Challenge Progress</span>
            <span className="text-sm text-zinc-400">{currentIndex + 1} of {totalProblems}</span>
          </div>
          <div className="h-2 w-full rounded-full bg-zinc-800">
            <motion.div
              className="h-full rounded-full bg-emerald-500"
              initial={{ width: `${((currentIndex) / totalProblems) * 100}%` }}
              animate={{ width: `${((currentIndex + 1) / totalProblems) * 100}%` }}
              transition={{ duration: 0.5 }}
            />
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center p-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-md text-center"
          >
            <div className="mb-6">
              <p className="text-sm text-zinc-500 mb-2">Problem {currentIndex + 1} Score</p>
              <p className={`text-6xl font-bold ${getScoreColor(lastScore)}`}>{lastScore}</p>
              <p className={`text-xl ${getScoreColor(lastScore)}`}>{getScoreLabel(lastScore)}</p>
            </div>

            <div className="mb-8 rounded-lg border border-zinc-800 bg-zinc-900/50 p-4">
              <p className="text-sm text-zinc-400">{currentProblem.title}</p>
              <Badge
                className={
                  currentProblem.difficulty === "Easy"
                    ? "bg-emerald-500/20 text-emerald-400 mt-2"
                    : currentProblem.difficulty === "Medium"
                      ? "bg-amber-500/20 text-amber-400 mt-2"
                      : "bg-red-500/20 text-red-400 mt-2"
                }
              >
                {currentProblem.difficulty}
              </Badge>
            </div>

            <Button onClick={handleNextProblem} size="lg" className="bg-blue-600 hover:bg-blue-500">
              {isLastProblem ? (
                <>
                  <Trophy className="mr-2 h-5 w-5" />
                  View Results
                </>
              ) : (
                <>
                  Next Problem
                  <ArrowRight className="ml-2 h-5 w-5" />
                </>
              )}
            </Button>

            {!isLastProblem && (
              <p className="mt-4 text-sm text-zinc-500">
                Next: {problems[currentIndex + 1].difficulty} difficulty
              </p>
            )}
          </motion.div>
        </div>
      </div>
    )
  }

  // Active Problem View
  return (
    <div className="flex h-full flex-col bg-[#09090b]">
      {/* Top Bar with Progress */}
      <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-3">
        <div className="flex items-center gap-4">
          <Button
            onClick={onBack}
            variant="ghost"
            size="sm"
            className="text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Exit Challenge
          </Button>
          <div className="h-4 w-px bg-zinc-800" />
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-amber-400" />
            <span className="text-sm text-zinc-400">
              Problem <span className="text-zinc-100 font-medium">{currentIndex + 1}</span> of {totalProblems}
            </span>
          </div>
        </div>

        {/* Mini Progress */}
        <div className="flex items-center gap-2">
          {problems.map((_, idx) => (
            <div
              key={idx}
              className={`h-2 w-8 rounded-full transition-colors ${
                idx < currentIndex
                  ? "bg-emerald-500"
                  : idx === currentIndex
                    ? "bg-blue-500"
                    : "bg-zinc-700"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Split Panels */}
      <div className="flex flex-1 overflow-hidden">
        <ProblemPanel problem={currentProblem} />
        <ChallengeVoiceIDE
          simulationState={simulationState}
          setSimulationState={setSimulationState}
          readingTime={currentProblem.readingTime}
          problemId={currentProblem.id}
          personalizedScenario={currentProblem.personalizedScenario}
          personalizedQuestion={currentProblem.personalizedQuestion}
          onProblemComplete={handleProblemComplete}
        />
      </div>
    </div>
  )
}

// Modified VoiceIDE wrapper for Challenge mode that reports score on completion
interface ChallengeVoiceIDEProps {
  simulationState: SimulationState
  setSimulationState: (state: SimulationState) => void
  readingTime?: number
  problemId?: string
  personalizedScenario?: string
  personalizedQuestion?: string
  onProblemComplete: (score: number) => void
}

function ChallengeVoiceIDE({
  simulationState,
  setSimulationState,
  readingTime,
  problemId,
  personalizedScenario,
  personalizedQuestion,
  onProblemComplete,
}: ChallengeVoiceIDEProps) {
  const [evaluationScore, setEvaluationScore] = useState<number | null>(null)

  const handleEvaluationComplete = (score: number) => {
    setEvaluationScore(score)
  }

  const handleContinue = () => {
    if (evaluationScore !== null) {
      onProblemComplete(evaluationScore)
    }
  }

  return (
    <div className="flex w-1/2 flex-col bg-[#09090b]">
      <div className="flex-1">
        <VoiceIDE
          simulationState={simulationState}
          setSimulationState={setSimulationState}
          readingTime={readingTime}
          problemId={problemId}
          personalizedScenario={personalizedScenario}
          personalizedQuestion={personalizedQuestion}
          onEvaluationComplete={handleEvaluationComplete}
        />
      </div>
      
      {/* Continue button when in feedback state */}
      {simulationState === "feedback" && evaluationScore !== null && (
        <div className="border-t border-zinc-800 p-4">
          <Button
            onClick={handleContinue}
            className="w-full bg-blue-600 hover:bg-blue-500"
            size="lg"
          >
            Continue to Next
            <ArrowRight className="ml-2 h-5 w-5" />
          </Button>
        </div>
      )}
    </div>
  )
}
