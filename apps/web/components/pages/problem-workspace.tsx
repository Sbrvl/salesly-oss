"use client"

import { useState } from "react"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ProblemPanel } from "../problem-panel"
import { VoiceIDE } from "../voice-ide"
import type { Problem, SimulationState } from "../sales-trainer"

interface ProblemWorkspaceProps {
  problem: Problem
  onBack: () => void
}

export function ProblemWorkspace({ problem, onBack }: ProblemWorkspaceProps) {
  const [simulationState, setSimulationState] = useState<SimulationState>(
    problem.readingTime ? "reading" : "idle"
  )

  return (
    <div className="flex h-full flex-col bg-background">
      {/* Top Bar */}
      <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-3">
        <div className="flex items-center gap-4">
          <Button
            onClick={onBack}
            variant="ghost"
            size="sm"
            className="text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Dashboard
          </Button>
          <div className="h-4 w-px bg-zinc-800" />
          <span className="text-sm text-zinc-400">
            Problem: <span className="text-zinc-100">{problem.title}</span>
          </span>
        </div>
      </div>

      {/* Split Panels */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Panel - Problem Context */}
        <ProblemPanel problem={problem} />

        {/* Right Panel - Voice IDE */}
        <VoiceIDE 
          simulationState={simulationState} 
          setSimulationState={setSimulationState}
          readingTime={problem.readingTime}
          problemId={problem.id}
          personalizedScenario={problem.personalizedScenario}
          personalizedQuestion={problem.personalizedQuestion}
        />
      </div>
    </div>
  )
}
