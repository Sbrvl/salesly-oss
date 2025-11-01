"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { Target, Zap, TrendingUp, ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import type { Problem } from "@/components/sales-trainer"
import type { DatabaseProblem } from "@/lib/types"
import {
  getProblemId,
  getProblemObjectionType,
  getProblemPoints,
  getProblemQuestion,
  getProblemReadingTime,
  getProblemScenario,
} from "@/lib/problem-adapter"

interface InterviewPageProps {
  onStartInterview: (problems: Problem[]) => void
}

type DifficultyMode = "progressive" | "fixed"
type FixedDifficulty = "Easy" | "Medium" | "Hard"
type ProblemCount = 3 | 5 | 7

const mapDatabaseProblemToDisplay = (
  dbProblem: DatabaseProblem & { topic?: string },
  status?: "solved" | "attempted" | "todo"
): Problem => {
  const resolvedId = getProblemId(dbProblem) || ""
  const scenario = getProblemScenario(dbProblem)
  const question = getProblemQuestion(dbProblem)

  return {
    id: resolvedId,
    title: dbProblem.title,
    difficulty: dbProblem.difficulty || "Medium",
    objectionType: getProblemObjectionType(dbProblem),
    acceptanceRate: getProblemPoints(dbProblem),
    status: status || "todo",
    industry: dbProblem.industry || "General",
    scenario: scenario || undefined,
    question: question || undefined,
    readingTime: getProblemReadingTime(dbProblem),
  }
}

function calculateReadingTime(scenario: string, question: string): number {
  const combinedText = `${scenario} ${question}`.trim()
  if (!combinedText) return 30
  const wordCount = combinedText.split(/\s+/).filter((word) => word.length > 0).length
  const readingTimeSeconds = Math.ceil((wordCount / 200) * 60)
  return Math.max(15, Math.min(120, readingTimeSeconds))
}

export function InterviewPage({ onStartInterview }: InterviewPageProps) {
  const [problemCount, setProblemCount] = useState<ProblemCount>(3)
  const [difficultyMode, setDifficultyMode] = useState<DifficultyMode>("progressive")
  const [fixedDifficulty, setFixedDifficulty] = useState<FixedDifficulty>("Medium")
  const [isLoading, setIsLoading] = useState(false)
  const [problems, setProblems] = useState<Problem[]>([])
  const [isFetchingProblems, setIsFetchingProblems] = useState(true)

  // Fetch all problems on mount
  useEffect(() => {
    async function fetchProblems() {
      try {
        setIsFetchingProblems(true)
        const response = await fetch("/api/problems")
        if (!response.ok) throw new Error("Failed to fetch problems")
        const data: DatabaseProblem[] = await response.json()
        const mappedProblems = data.map((dbProblem) =>
          mapDatabaseProblemToDisplay(dbProblem, "todo")
        )
        setProblems(mappedProblems)
      } catch (error) {
        console.error("Error fetching problems:", error)
      } finally {
        setIsFetchingProblems(false)
      }
    }
    fetchProblems()
  }, [])

  const getProgressiveDistribution = (count: ProblemCount) => {
    switch (count) {
      case 3:
        return { easy: 1, medium: 1, hard: 1 }
      case 5:
        return { easy: 2, medium: 2, hard: 1 }
      case 7:
        return { easy: 2, medium: 3, hard: 2 }
    }
  }

  const selectProblems = (): Problem[] => {
    if (difficultyMode === "fixed") {
      const filteredProblems = problems.filter((p) => p.difficulty === fixedDifficulty)
      const shuffled = [...filteredProblems].sort(() => Math.random() - 0.5)
      return shuffled.slice(0, problemCount)
    } else {
      const distribution = getProgressiveDistribution(problemCount)
      const easyProblems = problems.filter((p) => p.difficulty === "Easy")
      const mediumProblems = problems.filter((p) => p.difficulty === "Medium")
      const hardProblems = problems.filter((p) => p.difficulty === "Hard")

      const shuffledEasy = [...easyProblems].sort(() => Math.random() - 0.5)
      const shuffledMedium = [...mediumProblems].sort(() => Math.random() - 0.5)
      const shuffledHard = [...hardProblems].sort(() => Math.random() - 0.5)

      const selectedProblems: Problem[] = [
        ...shuffledEasy.slice(0, distribution.easy),
        ...shuffledMedium.slice(0, distribution.medium),
        ...shuffledHard.slice(0, distribution.hard),
      ]

      return selectedProblems
    }
  }

  const personalizeProblems = async (problemsList: Problem[]): Promise<Problem[]> => {
    const personalized: Problem[] = []
    for (const problem of problemsList) {
      try {
        const response = await fetch("/api/problems/start", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ problemId: problem.id }),
        })
        if (response.ok) {
          const data = await response.json()
          const readingTime = calculateReadingTime(data.scenario || "", data.question || "")
          personalized.push({
            ...problem,
            personalizedScenario: data.scenario,
            personalizedQuestion: data.question,
            readingTime,
          })
        } else {
          personalized.push(problem)
        }
      } catch {
        personalized.push(problem)
      }
    }
    return personalized
  }

  const handleStartInterview = async () => {
    setIsLoading(true)
    try {
      const selectedProblems = selectProblems()
      if (selectedProblems.length < problemCount) {
        alert(`Not enough problems available. Found ${selectedProblems.length} problems.`)
        setIsLoading(false)
        return
      }
      const personalizedProblems = await personalizeProblems(selectedProblems)
      onStartInterview(personalizedProblems)
    } catch (error) {
      console.error("Error starting interview:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const availableCounts = {
    easy: problems.filter((p) => p.difficulty === "Easy").length,
    medium: problems.filter((p) => p.difficulty === "Medium").length,
    hard: problems.filter((p) => p.difficulty === "Hard").length,
  }

  const canStart = () => {
    if (isFetchingProblems) return false
    if (difficultyMode === "fixed") {
      return availableCounts[fixedDifficulty.toLowerCase() as keyof typeof availableCounts] >= problemCount
    } else {
      const dist = getProgressiveDistribution(problemCount)
      return (
        availableCounts.easy >= dist.easy &&
        availableCounts.medium >= dist.medium &&
        availableCounts.hard >= dist.hard
      )
    }
  }

  return (
    <div className="min-h-full bg-[#09090b]">
      {/* Header - matches Dashboard, Leaderboard, Settings */}
      <div className="border-b border-zinc-800 px-8 py-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/20">
            <Target className="h-5 w-5 text-amber-400" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-zinc-100">Interview Challenge</h1>
            <p className="mt-1 text-sm text-zinc-500">
              Practice like a real sales interview with sequential problems
            </p>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto max-w-2xl p-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-zinc-800 bg-[#18181b] p-8"
        >
          {/* Problem Count */}
          <div className="mb-8">
            <Label className="mb-4 block text-sm font-medium text-zinc-300">
              Number of Problems
            </Label>
            <div className="flex gap-3">
              {([3, 5, 7] as ProblemCount[]).map((count) => (
                <button
                  key={count}
                  onClick={() => setProblemCount(count)}
                  className={cn(
                    "flex h-16 w-20 flex-col items-center justify-center rounded-lg border-2 transition-all",
                    problemCount === count
                      ? "border-amber-500 bg-amber-500/10 text-amber-400"
                      : "border-zinc-700 bg-zinc-800/50 text-zinc-400 hover:border-zinc-600"
                  )}
                >
                  <span className="text-2xl font-bold">{count}</span>
                  <span className="text-xs">problems</span>
                </button>
              ))}
            </div>
          </div>

          {/* Difficulty Mode */}
          <div className="mb-8">
            <Label className="mb-4 block text-sm font-medium text-zinc-300">
              Difficulty Mode
            </Label>
            <RadioGroup
              value={difficultyMode}
              onValueChange={(value) => setDifficultyMode(value as DifficultyMode)}
              className="space-y-3"
            >
              <div
                className={cn(
                  "flex items-start gap-3 rounded-lg border-2 p-4 transition-all cursor-pointer",
                  difficultyMode === "progressive"
                    ? "border-amber-500 bg-amber-500/10"
                    : "border-zinc-700 bg-[#18181b] hover:border-zinc-600"
                )}
                onClick={() => setDifficultyMode("progressive")}
              >
                <RadioGroupItem value="progressive" id="progressive" className="mt-1" />
                <div className="flex-1">
                  <Label htmlFor="progressive" className="cursor-pointer">
                    <div className="flex items-center gap-2 text-zinc-100">
                      <TrendingUp className="h-4 w-4 text-amber-400" />
                      Progressive
                    </div>
                    <p className="mt-1 text-sm text-zinc-500">
                      Start with Easy problems and increase to Hard
                    </p>
                  </Label>
                  {difficultyMode === "progressive" && (
                    <div className="mt-3 flex items-center gap-2 text-xs text-zinc-400">
                      {problemCount === 3 && "1 Easy → 1 Medium → 1 Hard"}
                      {problemCount === 5 && "2 Easy → 2 Medium → 1 Hard"}
                      {problemCount === 7 && "2 Easy → 3 Medium → 2 Hard"}
                    </div>
                  )}
                </div>
              </div>

              <div
                className={cn(
                  "flex items-start gap-3 rounded-lg border-2 p-4 transition-all cursor-pointer",
                  difficultyMode === "fixed"
                    ? "border-amber-500 bg-amber-500/10"
                    : "border-zinc-700 bg-[#18181b] hover:border-zinc-600"
                )}
                onClick={() => setDifficultyMode("fixed")}
              >
                <RadioGroupItem value="fixed" id="fixed" className="mt-1" />
                <div className="flex-1">
                  <Label htmlFor="fixed" className="cursor-pointer">
                    <div className="flex items-center gap-2 text-zinc-100">
                      <Zap className="h-4 w-4 text-blue-400" />
                      Fixed Difficulty
                    </div>
                    <p className="mt-1 text-sm text-zinc-500">
                      All problems at the same difficulty level
                    </p>
                  </Label>
                  {difficultyMode === "fixed" && (
                    <div className="mt-3">
                      <Select
                        value={fixedDifficulty}
                        onValueChange={(value) => setFixedDifficulty(value as FixedDifficulty)}
                      >
                        <SelectTrigger className="w-40 border-zinc-700 bg-[#18181b]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="border-zinc-700 bg-[#18181b]">
                          <SelectItem value="Easy" className="text-emerald-400">
                            Easy ({availableCounts.easy} available)
                          </SelectItem>
                          <SelectItem value="Medium" className="text-amber-400">
                            Medium ({availableCounts.medium} available)
                          </SelectItem>
                          <SelectItem value="Hard" className="text-red-400">
                            Hard ({availableCounts.hard} available)
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              </div>
            </RadioGroup>
          </div>

          {/* Start Button */}
          <Button
            onClick={handleStartInterview}
            disabled={isLoading || !canStart()}
            size="lg"
            className="w-full bg-amber-500 text-zinc-900 hover:bg-amber-400 disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <div className="mr-2 h-5 w-5 animate-spin rounded-full border-2 border-zinc-900 border-t-transparent" />
                Preparing Interview...
              </>
            ) : isFetchingProblems ? (
              "Loading problems..."
            ) : (
              <>
                <Target className="mr-2 h-5 w-5" />
                Start Interview
              </>
            )}
          </Button>

          {!canStart() && !isFetchingProblems && (
            <p className="mt-3 text-center text-sm text-red-400">
              Not enough problems available for this configuration
            </p>
          )}
        </motion.div>
      </div>
    </div>
  )
}
