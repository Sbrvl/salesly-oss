"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { Filter, Search, Flame, ChevronDown, Play, Package } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import type { Problem } from "../sales-trainer"
import type { OnboardingData } from "./onboarding-page"
import type { DatabaseProblem } from "@/lib/types"
import { getProblemId, getProblemObjectionType, getProblemPoints, getProblemQuestion, getProblemReadingTime, getProblemScenario } from "@/lib/problem-adapter"

interface DashboardPageProps {
  onSolveProblem: (problem: Problem) => void
  onboardingData?: OnboardingData | null
}

// Map database Problem to display Problem format
const mapDatabaseProblemToDisplay = (
  dbProblem: DatabaseProblem & { topic?: string },
  status?: 'solved' | 'attempted' | 'todo'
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
    dealStage: dbProblem.deal_stage || "general",
  }
}

// Build current-month heat map grid from activityByDate (weeks × 7 days, Sun–Sat)
function buildMonthActivityGrid(activityByDate: Record<string, number> | undefined) {
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth()
  const firstDay = new Date(year, month, 1)
  const lastDay = new Date(year, month + 1, 0)
  const startOffset = firstDay.getDay()
  const daysInMonth = lastDay.getDate()
  const totalCells = startOffset + daysInMonth
  const numWeeks = Math.ceil(totalCells / 7)
  const grid: { count: number }[][] = []
  for (let weekIndex = 0; weekIndex < numWeeks; weekIndex++) {
    const row: { count: number }[] = []
    for (let dayIndex = 0; dayIndex < 7; dayIndex++) {
      const dayOfMonth = weekIndex * 7 + dayIndex - startOffset + 1
      if (dayOfMonth < 1 || dayOfMonth > daysInMonth) {
        row.push({ count: 0 })
      } else {
        const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(dayOfMonth).padStart(2, "0")}`
        row.push({ count: activityByDate?.[dateStr] ?? 0 })
      }
    }
    grid.push(row)
  }
  return grid
}

const truncateDescription = (text: string, maxLength = 40) => {
  if (!text) return ""
  if (text.length <= maxLength) return text
  return text.slice(0, maxLength).trim() + "..."
}

const getIndustryLabel = (id: string) => {
  const industries: Record<string, string> = {
    saas: "SaaS",
    "real-estate": "Real Estate",
    finance: "Finance",
    "medical-devices": "Medical Devices",
    logistics: "Logistics",
    "marketing-services": "Marketing Services",
  }
  return industries[id] || id
}

const getDealSizeLabel = (id: string) => {
  const sizes: Record<string, string> = {
    high: "High Ticket",
    mid: "Mid Market",
    low: "Low Ticket",
  }
  return sizes[id] || id
}


function calculateReadingTime(scenario: string, question: string): number {
  const combinedText = `${scenario} ${question}`.trim()
  if (!combinedText) return 30 // Default 30 seconds
  const wordCount = combinedText.split(/\s+/).filter(word => word.length > 0).length
  // Average reading speed: 200 words per minute = ~3.33 words per second
  const readingTimeSeconds = Math.ceil((wordCount / 200) * 60)
  // Minimum 15 seconds, maximum 120 seconds
  return Math.max(15, Math.min(120, readingTimeSeconds))
}

interface DashboardStats {
  stats: {
    average_score: number
    problems_solved: number
    current_streak: number
    total_points: number
  }
  activityByDate?: Record<string, number>
}

export function DashboardPage({ onSolveProblem, onboardingData }: DashboardPageProps) {
  const [difficultyFilter, setDifficultyFilter] = useState<string>("all")
  const [objectionFilter, setObjectionFilter] = useState<string>("all")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [searchQuery, setSearchQuery] = useState("")
  const [problems, setProblems] = useState<Problem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [dashboardStats, setDashboardStats] = useState<DashboardStats | null>(null)
  const [isLoadingStats, setIsLoadingStats] = useState(true)
  const [personalizingProblemId, setPersonalizingProblemId] = useState<string | null>(null)
  const [availableTopics, setAvailableTopics] = useState<string[]>([])

  // Fetch problems from API on mount
  useEffect(() => {
    const fetchProblems = async () => {
      try {
        setIsLoading(true)
        
        // Fetch problems and statuses in parallel
        const [problemsResponse, statusesResponse] = await Promise.all([
          fetch('/api/problems'),
          fetch('/api/problems/status').catch(() => null) // Allow status fetch to fail gracefully
        ])

        if (!problemsResponse.ok) {
          throw new Error('Failed to fetch problems')
        }

        const data: DatabaseProblem[] = await problemsResponse.json()
        
        // Get statuses if available
        let statusMap: Record<string, 'solved' | 'attempted' | 'todo'> = {}
        if (statusesResponse && statusesResponse.ok) {
          const statusData = await statusesResponse.json()
          statusMap = statusData.statuses || {}
        }

        // Map database problems to display format with statuses
        const mappedProblems = data.map((dbProblem) => 
          mapDatabaseProblemToDisplay(dbProblem, (dbProblem.id ? statusMap[dbProblem.id] : undefined) || 'todo')
        )
        
        setProblems(mappedProblems)
        setError(null)
      } catch (err) {
        console.error('Error fetching problems:', err)
        setError(err instanceof Error ? err.message : 'Failed to load problems')
        // Keep empty array on error
        setProblems([])
      } finally {
        setIsLoading(false)
      }
    }

    fetchProblems()
  }, [])

  // Fetch unique topics for filter
  useEffect(() => {
    const fetchTopics = async () => {
      try {
        const response = await fetch('/api/problems/topics')
        if (!response.ok) {
          throw new Error('Failed to fetch topics')
        }
        const data = await response.json()
        setAvailableTopics(data.topics || [])
      } catch (err) {
        console.error('Error fetching topics:', err)
        // Continue with empty array on error
      }
    }

    fetchTopics()
  }, [])

  // Fetch dashboard stats
  useEffect(() => {
    async function fetchDashboardStats() {
      try {
        setIsLoadingStats(true)
        const response = await fetch('/api/user/dashboard-data')
        
        if (!response.ok) {
          throw new Error('Failed to fetch dashboard stats')
        }

        const data = await response.json()
        setDashboardStats({
          stats: { ...data.stats, total_points: data.stats?.total_points ?? 0 },
          activityByDate: data.activityByDate ?? {},
        })
      } catch (err) {
        console.error('Error fetching dashboard stats:', err)
        // Continue with null stats on error
      } finally {
        setIsLoadingStats(false)
      }
    }

    fetchDashboardStats()
  }, [])

  const handleSolveProblem = async (problem: Problem) => {
    setPersonalizingProblemId(problem.id)
    try {
      const response = await fetch('/api/problems/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ problemId: problem.id }),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.error || 'Failed to personalize problem')
      }

      const data = await response.json()
      // Calculate reading time based on scenario and question length
      const readingTime = calculateReadingTime(data.scenario || '', data.question || '')
      // Pass the personalized data to onSolveProblem
      onSolveProblem({
        ...problem,
        personalizedScenario: data.scenario,
        personalizedQuestion: data.question,
        readingTime,
      })
    } catch (error) {
      console.error('Error personalizing problem:', error)
      // On error, still proceed with the problem (fallback to generic)
      onSolveProblem(problem)
    } finally {
      setPersonalizingProblemId(null)
    }
  }


  const filteredProblems = problems.filter((p) => {
    if (difficultyFilter !== "all" && p.difficulty !== difficultyFilter) return false
    if (objectionFilter !== "all" && p.objectionType !== objectionFilter) return false
    if (statusFilter !== "all" && p.status !== statusFilter) return false
    if (searchQuery && !p.title.toLowerCase().includes(searchQuery.toLowerCase())) return false
    return true
  })

  return (
    <div className="min-h-full bg-background">
      {/* Header */}
      <div className="border-b border-zinc-800 px-8 py-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-zinc-100">Problem Set</h1>
            <p className="mt-1 text-sm text-zinc-500">Master sales objections through deliberate practice</p>
          </div>

          {onboardingData && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex items-center gap-3 rounded-lg border border-zinc-700 bg-zinc-800/50 px-4 py-2"
            >
              {onboardingData.profilePicture ? (
                <img
                  src={onboardingData.profilePicture || "/placeholder.svg"}
                  alt="Profile"
                  className="h-8 w-8 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-500/20">
                  <Package className="h-4 w-4 text-blue-400" />
                </div>
              )}
              <div className="flex flex-col">
                <span className="text-sm font-medium text-zinc-200">
                  {truncateDescription(onboardingData.productDescription, 30)}
                </span>
                <span className="text-xs text-zinc-500">
                  {getIndustryLabel(onboardingData.industry)} • {getDealSizeLabel(onboardingData.dealSize)}
                </span>
              </div>
            </motion.div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex flex-col lg:flex-row">
        {/* Main Content */}
        <div className="flex-1 p-8">
          {/* Filters Row */}
          <div className="mb-6 flex flex-wrap items-center gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search problems..."
                className="h-10 border-zinc-800 bg-card pl-10 text-zinc-100 placeholder:text-zinc-600"
              />
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-10 border-zinc-800 bg-card text-zinc-300 hover:bg-zinc-800">
                  <Filter className="mr-2 h-4 w-4" />
                  Difficulty
                  <ChevronDown className="ml-2 h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="border-zinc-800 bg-card">
                <DropdownMenuItem
                  onClick={() => setDifficultyFilter("all")}
                  className="text-zinc-300 focus:bg-zinc-800"
                >
                  All
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setDifficultyFilter("Easy")}
                  className="text-emerald-400 focus:bg-zinc-800"
                >
                  Easy
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setDifficultyFilter("Medium")}
                  className="text-amber-400 focus:bg-zinc-800"
                >
                  Medium
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setDifficultyFilter("Hard")}
                  className="text-red-400 focus:bg-zinc-800"
                >
                  Hard
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-10 border-zinc-800 bg-card text-zinc-300 hover:bg-zinc-800">
                  Objection Type
                  <ChevronDown className="ml-2 h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="border-zinc-800 bg-card">
                <DropdownMenuItem onClick={() => setObjectionFilter("all")} className="text-zinc-300 focus:bg-zinc-800">
                  All
                </DropdownMenuItem>
                {availableTopics.map((topic) => (
                  <DropdownMenuItem
                    key={topic}
                    onClick={() => setObjectionFilter(topic)}
                    className="text-zinc-300 focus:bg-zinc-800"
                  >
                    {topic}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-10 border-zinc-800 bg-card text-zinc-300 hover:bg-zinc-800">
                  Status
                  <ChevronDown className="ml-2 h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="border-zinc-800 bg-card">
                <DropdownMenuItem onClick={() => setStatusFilter("all")} className="text-zinc-300 focus:bg-zinc-800">
                  All
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setStatusFilter("solved")}
                  className="text-emerald-400 focus:bg-zinc-800"
                >
                  Solved
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setStatusFilter("attempted")}
                  className="text-amber-400 focus:bg-zinc-800"
                >
                  Attempted
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setStatusFilter("todo")} className="text-zinc-400 focus:bg-zinc-800">
                  Todo
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Problems Table */}
          <div className="rounded-xl border border-zinc-800 bg-card overflow-hidden">
            {/* Table Header */}
            <div className="grid grid-cols-12 gap-4 border-b border-zinc-800 bg-surface px-6 py-3 text-xs font-medium uppercase tracking-wider text-zinc-500">
              <div className="col-span-1">Status</div>
              <div className="col-span-5">Problem</div>
              <div className="col-span-2">Acceptance</div>
              <div className="col-span-2">Difficulty</div>
              <div className="col-span-2">Action</div>
            </div>

            {/* Table Body */}
            <div className="divide-y divide-zinc-800">
              {isLoading ? (
                <div className="px-6 py-12 text-center text-zinc-400">
                  Loading problems...
                </div>
              ) : error ? (
                <div className="px-6 py-12 text-center text-red-400">
                  Error: {error}
                </div>
              ) : filteredProblems.length === 0 ? (
                <div className="px-6 py-12 text-center text-zinc-400">
                  No problems found
                </div>
              ) : (
                filteredProblems.map((problem, index) => (
                <motion.div
                  key={problem.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="grid grid-cols-12 gap-4 px-6 py-4 items-center hover:bg-zinc-800/50 transition-colors"
                >
                  <div className="col-span-1">
                    <div
                      className={cn(
                        "h-3 w-3 rounded-full",
                        problem.status === "solved"
                          ? "bg-emerald-500"
                          : problem.status === "attempted"
                            ? "bg-amber-500"
                            : "bg-zinc-600",
                      )}
                    />
                  </div>
                  <div className="col-span-5">
                    <p className="font-medium text-zinc-100">{problem.title}</p>
                    <p className="text-xs text-zinc-500">
                      {problem.objectionType} Objection • {getIndustryLabel(problem.industry)}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <span className="text-sm text-zinc-400">{problem.acceptanceRate}%</span>
                  </div>
                  <div className="col-span-2">
                    <Badge
                      className={cn(
                        "border-0",
                        problem.difficulty === "Easy"
                          ? "bg-emerald-500/20 text-emerald-400"
                          : problem.difficulty === "Medium"
                            ? "bg-amber-500/20 text-amber-400"
                            : "bg-red-500/20 text-red-400",
                      )}
                    >
                      {problem.difficulty}
                    </Badge>
                  </div>
                  <div className="col-span-2">
                    <Button
                      onClick={() => handleSolveProblem(problem)}
                      size="sm"
                      disabled={personalizingProblemId === problem.id}
                      className="h-8 bg-blue-500 text-white hover:bg-blue-600 disabled:opacity-50"
                    >
                      {personalizingProblemId === problem.id ? (
                        <>
                          <div className="mr-1 h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                          Personalizing...
                        </>
                      ) : (
                        <>
                          <Play className="mr-1 h-3 w-3" />
                          Solve
                        </>
                      )}
                    </Button>
                  </div>
                </motion.div>
              )))}
            </div>
          </div>
        </div>

        {/* Side Widget */}
        <div className="w-full lg:w-80 lg:border-l border-t lg:border-t-0 border-zinc-800 p-6">
          {/* Daily Streak Card */}
          <div className="rounded-xl border border-zinc-800 bg-[#18181b] p-5">
            <div className="mb-4 flex items-center gap-2">
              <Flame className="h-5 w-5 text-amber-500" />
              <h3 className="font-semibold text-zinc-100">Daily Streak</h3>
            </div>
            <div className="mb-4 flex items-baseline gap-2">
              {isLoadingStats ? (
                <span className="text-4xl font-bold text-emerald-400">...</span>
              ) : (
                <>
                  <span className="text-4xl font-bold text-emerald-400">{dashboardStats?.stats.current_streak || 0}</span>
                  <span className="text-sm text-zinc-500">days</span>
                </>
              )}
            </div>

            {/* Heat Map - current month */}
            <div className="mb-4">
              <p className="mb-2 text-xs text-zinc-500">
                Practice activity — {new Date().toLocaleString("default", { month: "long", year: "numeric" })}
              </p>
              <div className="flex gap-0.5">
                {buildMonthActivityGrid(dashboardStats?.activityByDate).map((row, weekIndex) => (
                  <div key={weekIndex} className="flex flex-col gap-0.5">
                    {row.map((cell, dayIndex) => (
                      <div
                        key={dayIndex}
                        className={cn(
                          "h-3 w-3 rounded-sm",
                          cell.count === 0
                            ? "bg-zinc-800"
                            : cell.count === 1
                              ? "bg-emerald-900"
                              : cell.count === 2
                                ? "bg-emerald-700"
                                : cell.count === 3
                                  ? "bg-emerald-500"
                                  : "bg-emerald-400",
                        )}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>Less</span>
              <div className="flex items-center gap-2">
                <div className="flex gap-1">
                  <div className="h-3 w-3 rounded-sm bg-zinc-800" title="0 problems" />
                  <div className="h-3 w-3 rounded-sm bg-emerald-900" title="1 problem" />
                  <div className="h-3 w-3 rounded-sm bg-emerald-700" title="2 problems" />
                  <div className="h-3 w-3 rounded-sm bg-emerald-500" title="3 problems" />
                  <div className="h-3 w-3 rounded-sm bg-emerald-400" title="4+ problems" />
                </div>
                <span className="text-zinc-600">0 · 1 · 2 · 3 · 4+</span>
              </div>
              <span>More</span>
            </div>
            <p className="mt-1.5 text-[10px] text-zinc-600">
              Shade = problems solved that day (gray = none, darker green = 1, brightest = 4+)
            </p>
          </div>

          {/* Stats Card */}
          <div className="mt-4 rounded-xl border border-zinc-800 bg-card p-5">
            <h3 className="mb-4 font-semibold text-zinc-100">Your Stats</h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-zinc-500">Problems Solved</span>
                {isLoadingStats ? (
                  <span className="font-medium text-zinc-100">...</span>
                ) : (
                  <span className="font-medium text-zinc-100">{dashboardStats?.stats.problems_solved || 0}</span>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-zinc-500">Average Grade</span>
                {isLoadingStats ? (
                  <span className="font-medium text-emerald-400">...</span>
                ) : (
                  <span className="font-medium text-emerald-400">
                    {((dashboardStats?.stats.average_score || 0) * 100).toFixed(0)}%
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-zinc-500">Total Points</span>
                {isLoadingStats ? (
                  <span className="font-medium text-emerald-400">...</span>
                ) : (
                  <span className="font-medium text-emerald-400">
                    {(dashboardStats?.stats.total_points ?? 0).toLocaleString()}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
