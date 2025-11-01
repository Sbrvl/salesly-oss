"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { useUser } from "@auth0/nextjs-auth0/client"
import { Sidebar } from "./sidebar"
import type { OnboardingData } from "./pages/onboarding-page"
import { DashboardPage } from "./pages/dashboard-page"
import { ProblemWorkspace } from "./pages/problem-workspace"
import { ChallengeWorkspace, type ChallengeResult } from "./pages/challenge-workspace"
import { InterviewPage } from "./pages/interview-page"
import { LeaderboardPage } from "./pages/leaderboard-page"
import { ProfilePage } from "./pages/profile-page"
import { SettingsPage } from "./pages/settings-page"

export type PageType = "dashboard" | "problem" | "challenge" | "interview" | "leaderboard" | "profile" | "settings"
export type SimulationState = "idle" | "reading" | "recording" | "review" | "feedback"

export interface Problem {
  id: string
  title: string
  difficulty: "Easy" | "Medium" | "Hard"
  objectionType: string
  acceptanceRate: number
  status: "solved" | "attempted" | "todo"
  industry: string
  scenario?: string
  question?: string
  personalizedScenario?: string
  personalizedQuestion?: string
  readingTime?: number
  dealStage?: string
}

export function SalesTrainer() {
  const { user } = useUser()
  const [currentPage, setCurrentPage] = useState<PageType>("dashboard")
  const [selectedProblem, setSelectedProblem] = useState<Problem | null>(null)
  const [challengeProblems, setChallengeProblems] = useState<Problem[]>([])
  const [userProfile, setUserProfile] = useState<OnboardingData | null>(null)

  // Load user profile data from Auth0 metadata when user is available
  useEffect(() => {
    if (user && user.app_metadata?.onboardingData && !userProfile) {
      setUserProfile(user.app_metadata.onboardingData as OnboardingData)
    }
  }, [user, userProfile])

  // Refresh sidebar avatar from Supabase (profile picture and name)
  useEffect(() => {
    if (!user) return
    let cancelled = false
    fetch("/api/user/dashboard-data")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.profile) return
        const p = data.profile
        setUserProfile((prev) => {
          if (prev) {
            return {
              ...prev,
              profilePicture: p.profile_picture ?? prev.profilePicture,
              fullName: p.full_name ?? prev.fullName,
            }
          }
          return {
            profilePicture: p.profile_picture ?? null,
            fullName: p.full_name || "User",
            jobTitle: p.job_title || "",
            country: "",
            industry: p.industry || "",
            contactType: "email",
            contactValue: "",
            saleType: "product",
            dealSize: "mid",
            productDescription: "",
          } as OnboardingData
        })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [user])

  const handleSolveProblem = (problem: Problem) => {
    setSelectedProblem(problem)
    setCurrentPage("problem")
  }

  const handleStartChallenge = (problems: Problem[]) => {
    setChallengeProblems(problems)
    setCurrentPage("challenge")
  }

  const handleStartInterview = (problems: Problem[]) => {
    setChallengeProblems(problems)
    setCurrentPage("challenge")
  }

  const handleChallengeComplete = (results: ChallengeResult[]) => {
    console.log("Challenge completed:", results)
    // Could save results or show a summary
  }

  const handleBackToDashboard = () => {
    setCurrentPage("dashboard")
    setSelectedProblem(null)
    setChallengeProblems([])
  }

  const handleProfileUpdate = (data: Partial<OnboardingData>) => {
    if (userProfile) {
      setUserProfile({ ...userProfile, ...data })
    }
  }

  // Dashboard/app interface - assumes user is authenticated and onboarded (enforced by route protection)
  return (
      <div className="flex h-screen w-full overflow-hidden bg-background text-zinc-100">
        {/* Sidebar - fixed/sticky */}
        <Sidebar currentPage={currentPage} setCurrentPage={setCurrentPage} userProfile={userProfile} />

        {/* Main Content - flex-1 with h-screen and overflow-y-auto for internal scrolling */}
        <main className="flex-1 h-screen overflow-y-auto">
          <AnimatePresence mode="wait">
            {currentPage === "dashboard" && (
              <PageWrapper key="dashboard">
                <DashboardPage 
                  onSolveProblem={handleSolveProblem} 
                  onboardingData={userProfile} 
                />
              </PageWrapper>
            )}
            {currentPage === "problem" && selectedProblem && (
              <PageWrapper key="problem">
                <ProblemWorkspace problem={selectedProblem} onBack={handleBackToDashboard} />
              </PageWrapper>
            )}
            {currentPage === "challenge" && challengeProblems.length > 0 && (
              <PageWrapper key="challenge">
                <ChallengeWorkspace 
                  problems={challengeProblems} 
                  onBack={handleBackToDashboard}
                  onComplete={handleChallengeComplete}
                />
              </PageWrapper>
            )}
            {currentPage === "interview" && (
              <PageWrapper key="interview">
                <InterviewPage onStartInterview={handleStartInterview} />
              </PageWrapper>
            )}
            {currentPage === "leaderboard" && (
              <PageWrapper key="leaderboard">
                <LeaderboardPage userProfile={userProfile} />
              </PageWrapper>
            )}
            {currentPage === "profile" && (
              <PageWrapper key="profile">
                <ProfilePage userProfile={userProfile} onProfileUpdate={handleProfileUpdate} />
              </PageWrapper>
            )}
            {currentPage === "settings" && (
              <PageWrapper key="settings">
                <SettingsPage />
              </PageWrapper>
            )}
          </AnimatePresence>
        </main>
      </div>
    )
}

function PageWrapper({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.3, ease: "easeInOut" }}
      className="min-h-full"
    >
      {children}
    </motion.div>
  )
}
