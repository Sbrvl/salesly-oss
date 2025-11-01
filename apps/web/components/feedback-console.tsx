"use client"

import { motion } from "framer-motion"
import { RotateCcw, MessageSquare, TrendingUp } from "lucide-react"
import { Button } from "@/components/ui/button"

interface FeedbackConsoleProps {
  onReset: () => void
  evaluationData?: {
    overallScore: number
    criteria: Array<{ name: string; score: number }>
    analysis: Array<{ type: string; message: string }>
  }
}

const defaultCriteria = [
  { name: "Empathy", score: 92, color: "bg-emerald-500" },
  { name: "Pacing", score: 78, color: "bg-amber-500" },
  { name: "Objection Handling", score: 85, color: "bg-blue-500" },
  { name: "Value Articulation", score: 88, color: "bg-purple-500" },
]

const getCriteriaColor = (index: number) => {
  const colors = ["bg-emerald-500", "bg-amber-500", "bg-blue-500", "bg-purple-500"]
  return colors[index % colors.length]
}

// Score ranges for performance labels (0-100)
const getPerformanceInfo = (score: number) => {
  if (score >= 81) return { label: "Great Performance!", description: "You demonstrated strong objection handling and sales skills.", color: "text-emerald-400", circleColor: "#10b981" }
  if (score >= 61) return { label: "Good Performance", description: "Solid response with room for refinement.", color: "text-blue-400", circleColor: "#3b82f6" }
  if (score >= 41) return { label: "Average Performance", description: "Decent attempt—review the feedback to improve.", color: "text-amber-400", circleColor: "#f59e0b" }
  if (score >= 21) return { label: "Poor Performance", description: "Needs improvement. Focus on the key areas below.", color: "text-orange-400", circleColor: "#f97316" }
  return { label: "Bad Performance", description: "Significant room for growth. Practice and try again.", color: "text-red-400", circleColor: "#ef4444" }
}

const getAnalysisStyle = (type: string) => {
  switch (type) {
    case "warning":
      return "border-amber-500/30 bg-amber-500/5 text-amber-400"
    case "success":
      return "border-emerald-500/30 bg-emerald-500/5 text-emerald-400"
    case "tip":
      return "border-blue-500/30 bg-blue-500/5 text-blue-400"
    default:
      return "border-zinc-500/30 bg-zinc-500/5 text-zinc-400"
  }
}

export function FeedbackConsole({ onReset, evaluationData }: FeedbackConsoleProps) {
  const overallScore = evaluationData?.overallScore ?? 0
  const performanceInfo = getPerformanceInfo(overallScore)
  const criteria = evaluationData?.criteria?.map((item, index) => ({
    ...item,
    color: getCriteriaColor(index),
  })) ?? defaultCriteria
  const analysis = evaluationData?.analysis ?? [
    {
      type: "warning",
      message:
        "Pacing: You interrupted the prospect too early at the 0:12 mark. Try pausing for 2 seconds after they finish speaking before responding.",
    },
    {
      type: "success",
      message:
        "Excellent: Great use of the 'feel-felt-found' framework when addressing budget concerns. This builds rapport effectively.",
    },
    {
      type: "tip",
      message:
        'Tip: Consider quantifying the ROI more specifically. Instead of "significant savings," try "our clients typically see a 40% reduction in churn within 6 months."',
    },
  ]

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="flex flex-1 flex-col overflow-auto"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
        <h3 className="flex items-center gap-2 font-medium text-zinc-200">
          <TrendingUp className="h-4 w-4 text-emerald-400" />
          AI Feedback Console
        </h3>
        <Button onClick={onReset} variant="ghost" size="sm" className="text-zinc-400 hover:text-zinc-200">
          <RotateCcw className="mr-2 h-4 w-4" />
          Try Again
        </Button>
      </div>

      <div className="flex-1 overflow-auto p-6">
        {/* Score Card */}
        <div className="mb-8 flex items-center gap-8">
          {/* Circular Progress */}
          <div className="relative">
            <svg className="h-32 w-32 -rotate-90" viewBox="0 0 100 100">
              {/* Background Circle */}
              <circle
                cx="50"
                cy="50"
                r="40"
                stroke="currentColor"
                strokeWidth="8"
                fill="none"
                className="text-zinc-800"
              />
              {/* Progress Circle */}
              <motion.circle
                cx="50"
                cy="50"
                r="40"
                stroke={performanceInfo.circleColor}
                strokeWidth="8"
                fill="none"
                strokeLinecap="round"
                initial={{ strokeDasharray: "0 251.2" }}
                animate={{
                  strokeDasharray: `${(overallScore / 100) * 251.2} 251.2`,
                }}
                transition={{ duration: 1, ease: "easeOut" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <motion.span
                className="text-3xl font-bold text-zinc-100"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
              >
                {overallScore}
              </motion.span>
              <span className="text-xs text-zinc-500">/ 100</span>
            </div>
          </div>

          {/* Score Label */}
          <div>
            <h4 className={`mb-1 text-lg font-semibold ${performanceInfo.color}`}>{performanceInfo.label}</h4>
            <p className="text-sm text-zinc-500">{performanceInfo.description}</p>
          </div>
        </div>

        {/* Criteria Breakdown */}
        <div className="mb-8">
          <h4 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-400">Criteria Breakdown</h4>
          <div className="space-y-4">
            {criteria.map((item, index) => (
              <motion.div
                key={item.name}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-sm text-zinc-300">{item.name}</span>
                  <span className="text-sm font-medium text-zinc-200">{item.score}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
                  <motion.div
                    className={`h-full rounded-full ${item.color}`}
                    initial={{ width: 0 }}
                    animate={{ width: `${item.score}%` }}
                    transition={{ duration: 0.8, delay: 0.2 + index * 0.1 }}
                  />
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* AI Tips */}
        <div>
          <h4 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-400">AI Analysis</h4>
          <div className="space-y-3">
            {analysis.map((item, index) => {
              const styleClass = getAnalysisStyle(item.type)
              const iconColor = styleClass.includes("amber")
                ? "text-amber-400"
                : styleClass.includes("emerald")
                  ? "text-emerald-400"
                  : styleClass.includes("blue")
                    ? "text-blue-400"
                    : "text-zinc-400"
              const labelColor = styleClass.includes("amber")
                ? "text-amber-400"
                : styleClass.includes("emerald")
                  ? "text-emerald-400"
                  : styleClass.includes("blue")
                    ? "text-blue-400"
                    : "text-zinc-400"

              // Extract label from message (text before first colon) or use type
              const messageParts = item.message.split(":")
              const label = messageParts.length > 1 ? messageParts[0] : item.type.charAt(0).toUpperCase() + item.type.slice(1)
              const message = messageParts.length > 1 ? messageParts.slice(1).join(":").trim() : item.message

              return (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 + index * 0.1 }}
                  className={`flex gap-3 rounded-lg border ${styleClass} p-4`}
                >
                  <MessageSquare className={`h-5 w-5 shrink-0 ${iconColor}`} />
                  <div>
                    <p className="text-sm text-zinc-300">
                      <span className={`font-medium ${labelColor}`}>{label}:</span> {message}
                    </p>
                  </div>
                </motion.div>
              )
            })}
          </div>
        </div>
      </div>
    </motion.div>
  )
}
