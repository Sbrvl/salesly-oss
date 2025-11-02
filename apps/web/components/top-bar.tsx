"use client"

import { ChevronRight, Play, Upload, ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { SimulationState } from "./sales-trainer"

interface TopBarProps {
  simulationState: SimulationState
  onRunSimulation: () => void
}

export function TopBar({ simulationState, onRunSimulation }: TopBarProps) {
  return (
    <header className="flex h-14 items-center justify-between border-b border-gray-800 bg-surface px-4">
      {/* Breadcrumbs */}
      <nav className="flex items-center gap-1 text-sm">
        <span className="text-gray-500 hover:text-gray-300 cursor-pointer transition-colors">Problems</span>
        <ChevronRight className="h-4 w-4 text-gray-600" />
        <span className="text-gray-500 hover:text-gray-300 cursor-pointer transition-colors">Negotiation</span>
        <ChevronRight className="h-4 w-4 text-gray-600" />
        <span className="text-gray-100 font-medium">#404 Price Shock</span>
      </nav>

      {/* Action Buttons */}
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="sm"
          onClick={onRunSimulation}
          disabled={simulationState === "recording"}
          className="border-emerald-500/50 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 hover:text-emerald-300 disabled:opacity-50"
        >
          <Play className="mr-2 h-4 w-4" />
          Run Simulation
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="border-gray-700 bg-transparent text-gray-300 hover:bg-gray-800 hover:text-gray-100"
        >
          <Upload className="mr-2 h-4 w-4" />
          Submit to Leaderboard
        </Button>
        <Button variant="ghost" size="sm" className="text-gray-400 hover:bg-gray-800 hover:text-gray-100">
          Next Problem
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </header>
  )
}
