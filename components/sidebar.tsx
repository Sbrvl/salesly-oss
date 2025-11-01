"use client"

import Image from "next/image"
import { LayoutDashboard, Trophy, User, Settings, Target } from "lucide-react"
import { cn } from "@/lib/utils"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import type { PageType } from "./sales-trainer"
import type { OnboardingData } from "./pages/onboarding-page"

const navItems = [
  { icon: LayoutDashboard, label: "Problem Sets", page: "dashboard" as PageType },
  { icon: Target, label: "Interview", page: "interview" as PageType },
  { icon: Trophy, label: "Leaderboard", page: "leaderboard" as PageType },
]

interface SidebarProps {
  currentPage: PageType
  setCurrentPage: (page: PageType) => void
  userProfile?: OnboardingData | null
}

export function Sidebar({ currentPage, setCurrentPage, userProfile }: SidebarProps) {
  const profilePicture = userProfile?.profilePicture || null
  const initials = userProfile?.fullName
    ?.split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) || "JD"
  return (
    <TooltipProvider delayDuration={0}>
      <div className="flex h-full w-16 flex-col items-center border-r border-zinc-800 bg-surface py-4">
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="mb-8 flex h-10 w-10 items-center justify-center cursor-default">
              <Image
                src="/Gemini_Generated_Image_clvb2eclvb2eclvb.png"
                alt="Salesly"
                width={40}
                height={40}
                className="h-10 w-10 object-contain mix-blend-multiply dark:mix-blend-screen"
              />
            </div>
          </TooltipTrigger>
          <TooltipContent side="right" className="bg-zinc-900 text-zinc-100 border-zinc-800">
            Home
          </TooltipContent>
        </Tooltip>

        {/* Navigation Items */}
        <nav className="flex flex-1 flex-col items-center gap-2">
          {navItems.map((item) => (
            <Tooltip key={item.label}>
              <TooltipTrigger asChild>
                <button
                  onClick={() => setCurrentPage(item.page)}
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-lg transition-all duration-200",
                    currentPage === item.page
                      ? "bg-blue-500/20 text-blue-400"
                      : "text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300",
                  )}
                >
                  <item.icon className="h-5 w-5" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" className="bg-zinc-900 text-zinc-100 border-zinc-800">
                {item.label}
              </TooltipContent>
            </Tooltip>
          ))}
        </nav>

        {/* Bottom Actions */}
        <div className="mt-auto flex flex-col items-center gap-4">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => setCurrentPage("settings")}
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-lg transition-all duration-200",
                  currentPage === "settings"
                    ? "bg-blue-500/20 text-blue-400"
                    : "text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300",
                )}
              >
                <Settings className="h-5 w-5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right" className="bg-zinc-900 text-zinc-100 border-zinc-800">
              Settings
            </TooltipContent>
          </Tooltip>

          {/* User Avatar - navigates to Profile */}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => setCurrentPage("profile")}
                className={cn(
                  "relative rounded-full transition-all duration-200",
                  currentPage === "profile"
                    ? "ring-2 ring-blue-500 ring-offset-2 ring-offset-surface"
                    : "hover:ring-2 hover:ring-zinc-600 hover:ring-offset-2 hover:ring-offset-surface",
                )}
              >
                <Avatar className="h-9 w-9 border-2 border-zinc-700">
                  {profilePicture ? (
                    <AvatarImage src={profilePicture} />
                  ) : null}
                  <AvatarFallback className="bg-zinc-800 text-zinc-300 text-xs">
                    {initials || <User className="h-5 w-5 text-zinc-400" />}
                  </AvatarFallback>
                </Avatar>
                <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-surface bg-emerald-500" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right" className="bg-zinc-900 text-zinc-100 border-zinc-800">
              Profile
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </TooltipProvider>
  )
}
