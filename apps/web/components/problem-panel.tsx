"use client"

import { Badge } from "@/components/ui/badge"
import type { Problem } from "./sales-trainer"

interface ProblemPanelProps {
  activeTab?: string
  setActiveTab?: (tab: string) => void
  problem: Problem
}

export function ProblemPanel({ problem }: ProblemPanelProps) {
  const scenarioText = problem.personalizedScenario || problem.scenario
  const questionText = problem.personalizedQuestion || problem.question

  return (
    <div className="flex w-1/2 flex-col border-r border-zinc-800 bg-background">
      {/* Header */}
      <div className="border-b border-zinc-800 p-6">
        <div className="mb-3 flex items-center gap-3">
          <h1 className="text-xl font-semibold text-zinc-100">
            {problem.objectionType ? `Objection: "${problem.objectionType}"` : problem.title}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            className={
              problem.difficulty === "Easy"
                ? "bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 border-0"
                : problem.difficulty === "Medium"
                  ? "bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 border-0"
                  : "bg-red-500/20 text-red-400 hover:bg-red-500/30 border-0"
            }
          >
            {problem.difficulty}
          </Badge>
          <Badge className="bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 border-0">{problem.industry || "General"}</Badge>
          <Badge className="bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 border-0">{problem.objectionType}</Badge>
        </div>
      </div>

      {/* Description Content */}
      <div className="flex-1 overflow-auto p-6">
        {/* Scenario */}
        <section className="mb-8">
              <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-zinc-400">
                <span className="h-px flex-1 bg-zinc-800" />
                Scenario
                <span className="h-px flex-1 bg-zinc-800" />
              </h2>
              <div className="rounded-lg border border-zinc-800 bg-card p-5">
                {scenarioText ? (
                  <p className="leading-relaxed text-base text-zinc-300 whitespace-pre-wrap">
                    {scenarioText}
                  </p>
                ) : (
                  <p className="leading-relaxed text-base text-zinc-300">
                    You are a Senior Account Executive at{" "}
                    <span className="font-medium text-emerald-400">CloudFlow CRM</span>, selling enterprise-level customer
                    relationship management software. You're in the final stages of negotiation with{" "}
                    <span className="font-medium text-amber-400">Sarah Chen</span>, CFO of TechScale Inc., a rapidly
                    growing B2B SaaS company.
                  </p>
                )}
              </div>
            </section>

            {/* Objection/Question */}
            <section>
              <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-zinc-400">
                <span className="h-px flex-1 bg-zinc-800" />
                Objection/Question
                <span className="h-px flex-1 bg-zinc-800" />
              </h2>
              <div className="rounded-lg border border-zinc-800 bg-card p-5">
                {questionText ? (
                  <p className="text-base italic text-amber-200">
                    "{questionText}"
                  </p>
                ) : (
                  <p className="text-base italic text-amber-200">
                    "I've reviewed the proposal with my team, and while we love the product, the $180,000 annual license
                    fee is significantly above our budget. We were expecting something closer to $120,000. Is there any
                    flexibility here?"
                  </p>
                )}
              </div>
            </section>
      </div>
    </div>
  )
}
