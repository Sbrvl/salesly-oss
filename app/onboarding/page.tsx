"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useUser } from "@auth0/nextjs-auth0/client"
import { OnboardingPage, type OnboardingData } from "@/components/pages/onboarding-page"

export default function OnboardingRoute() {
  const router = useRouter()
  const { user, isLoading, error } = useUser()
  const [isCheckingDb, setIsCheckingDb] = useState(true)
  const [setupComplete, setSetupComplete] = useState(false)

  // Redirect to landing page if not authenticated
  useEffect(() => {
    if (!isLoading && !user) {
      router.push("/")
    }
  }, [user, isLoading, router])

  // EFFECT: Check Supabase for User Profile
  useEffect(() => {
    async function checkSetup() {
      if (!user) {
        setIsCheckingDb(false)
        return
      }

      try {
        // Call our API to see if user exists in DB and if onboarding is complete
        const res = await fetch(`/api/user/check?email=${encodeURIComponent(user.email || "")}`)
        const data = await res.json()
        // Check setupComplete from API response (which checks onboarding_completed)
        if (data.setupComplete) {
          setSetupComplete(true)
          // If already completed, redirect to dashboard
          router.push("/dashboard")
        }
      } catch (err) {
        console.error("Error checking user setup:", err)
        // Default to false on error - show onboarding
        setSetupComplete(false)
      } finally {
        setIsCheckingDb(false)
      }
    }

    if (user) {
      checkSetup()
    } else {
      setIsCheckingDb(false)
      setSetupComplete(false)
    }
  }, [user, router])

  // Log errors if any
  useEffect(() => {
    if (error) {
      console.error("Auth0 error:", error)
    }
  }, [error])

  const handleOnboardingComplete = async (data: OnboardingData) => {
    try {
      // Call the onboarding API which will create user in Supabase
      await fetch("/api/user/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ onboardingData: data }),
      })
      // Redirect to dashboard after successful onboarding
      router.push("/dashboard")
    } catch (err) {
      console.error("Error completing onboarding:", err)
      // On error, still try to redirect (the API might have succeeded)
      router.push("/dashboard")
    }
  }

  // STATE 1: LOADING (Show Spinner)
  if (isLoading || (user && isCheckingDb)) {
    return (
      <div className="flex items-center justify-center h-screen bg-zinc-950 text-white">
        Loading Salesly...
      </div>
    )
  }

  // STATE 2: NOT AUTHENTICATED - redirect handled in useEffect
  if (!user) {
    return null // Will redirect to landing page
  }

  // STATE 3: If already set up, redirect (handled in useEffect)
  if (setupComplete) {
    return null // Will redirect to dashboard
  }

  // STATE 4: LOGGED IN BUT NO SETUP (Show Onboarding Wizard)
  return (
    <main className="dark min-h-screen w-full bg-background text-zinc-100">
      <OnboardingPage onFinish={handleOnboardingComplete} />
    </main>
  )
}
