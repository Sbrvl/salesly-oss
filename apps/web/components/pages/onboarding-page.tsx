"use client"

import type React from "react"

import { useState, useRef, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { ArrowRight, ArrowLeft, Camera, Check, Sparkles, User, Linkedin, Mail } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { countries, industries, saleTypes, dealSizes } from "@/lib/onboarding-constants"

interface OnboardingPageProps {
  onFinish: (data: OnboardingData) => void
}

export interface OnboardingData {
  profilePicture: string | null
  fullName: string
  jobTitle: string
  country: string
  industry: string
  contactType: "linkedin" | "email"
  contactValue: string
  saleType: "product" | "service"
  dealSize: "high" | "mid" | "low"
  productDescription: string
}


export function OnboardingPage({ onFinish }: OnboardingPageProps) {
  const [step, setStep] = useState(1)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [profilePicture, setProfilePicture] = useState<string | null>(null)
  const [fullName, setFullName] = useState("")
  const [jobTitle, setJobTitle] = useState("")
  const [country, setCountry] = useState("")
  const [industry, setIndustry] = useState("")
  const [contactType, setContactType] = useState<"linkedin" | "email" | "">("")
  const [contactValue, setContactValue] = useState("")

  const [saleType, setSaleType] = useState<"product" | "service" | "">("")
  const [dealSize, setDealSize] = useState<"high" | "mid" | "low" | "">("")
  const [productDescription, setProductDescription] = useState("")

  const [isCompleting, setIsCompleting] = useState(false)
  const [completingText, setCompletingText] = useState("")

  const handleNext = () => {
    if (step < 2) setStep(step + 1)
  }

  const handleBack = () => {
    if (step > 1) setStep(step - 1)
  }

  const handlePhotoClick = () => {
    fileInputRef.current?.click()
  }

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      // Revoke old URL if exists
      if (profilePicture && profilePicture.startsWith("blob:")) {
        URL.revokeObjectURL(profilePicture)
      }
      const objectUrl = URL.createObjectURL(file)
      setProfilePicture(objectUrl)
    }
  }

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      if (profilePicture && profilePicture.startsWith("blob:")) {
        URL.revokeObjectURL(profilePicture)
      }
    }
  }, [profilePicture])

  const handleCompleteSetup = async () => {
    setIsCompleting(true)
    const messages = [
      "Setting up your profile...",
      "Analyzing your offer...",
      "Generating personalized content...",
      "Almost ready...",
    ]
    let index = 0
    setCompletingText(messages[0])

    const interval = setInterval(() => {
      index++
      if (index < messages.length) {
        setCompletingText(messages[index])
      }
    }, 500)

    const onboardingData: OnboardingData = {
      profilePicture,
      fullName,
      jobTitle,
      country,
      industry,
      contactType: contactType as "linkedin" | "email",
      contactValue,
      saleType: saleType as "product" | "service",
      dealSize: dealSize as "high" | "mid" | "low",
      productDescription,
    }

    try {
      // Attempt to save onboarding status to Auth0 user metadata
      // Note: This requires Auth0 Management API setup for full functionality
      await fetch("/api/user/onboarding", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ onboardingData }),
      })
    } catch (error) {
      console.error("Error saving onboarding status to Auth0:", error)
      // Continue with onboarding completion even if API call fails
    }

    setTimeout(() => {
      clearInterval(interval)
      setIsCompleting(false)
      onFinish(onboardingData)
    }, 2000)
  }

  const isValidLinkedIn = (v: string) =>
    /^(https?:\/\/)?(www\.)?linkedin\.com\/in\/[\w-]+\/?$/i.test(v.trim()) ||
    /^linkedin\.com\/in\/[\w-]+\/?$/i.test(v.trim())
  const isValidEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())
  const isContactValid =
    contactType && contactValue.trim() && (contactType === "linkedin" ? isValidLinkedIn(contactValue) : isValidEmail(contactValue))
  const canProceedStep1 = fullName.trim() && jobTitle.trim() && country && industry && isContactValid
  const canComplete = saleType && dealSize && productDescription.trim().length > 10

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-8">
      <div className="w-full max-w-2xl">
        <div className="mb-12 flex items-center justify-center gap-3">
          {[1, 2].map((s) => (
            <div key={s} className="flex items-center">
              <div
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all duration-300",
                  s < step
                    ? "border-emerald-500 bg-emerald-500 text-white"
                    : s === step
                      ? "border-blue-500 bg-blue-500/20 text-blue-400"
                      : "border-zinc-700 bg-zinc-800/50 text-zinc-500",
                )}
              >
                {s < step ? <Check className="h-5 w-5" /> : s}
              </div>
              {s < 2 && (
                <div
                  className={cn(
                    "ml-3 h-0.5 w-24 transition-all duration-300",
                    s < step ? "bg-emerald-500" : "bg-zinc-700",
                  )}
                />
              )}
            </div>
          ))}
        </div>

        {/* Step labels */}
        <div className="mb-8 flex justify-center gap-16 text-sm">
          <span className={cn(step === 1 ? "text-blue-400" : step > 1 ? "text-emerald-400" : "text-zinc-500")}>
            The Profile
          </span>
          <span className={cn(step === 2 ? "text-blue-400" : "text-zinc-500")}>The Offer</span>
        </div>

        {/* Step Content */}
        <AnimatePresence mode="wait">
          {step === 1 && (
            <StepWrapper key="step1">
              <div className="mb-8 text-center">
                <h1 className="mb-2 text-2xl font-semibold text-zinc-100">Tell us about yourself</h1>
                <p className="text-zinc-500">This helps personalize your training experience</p>
              </div>

              <div className="space-y-6">
                <div className="flex justify-center">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                  <button
                    onClick={handlePhotoClick}
                    className="group relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-zinc-700 bg-card transition-all hover:border-blue-500"
                  >
                    {profilePicture ? (
                      <img
                        src={profilePicture}
                        alt="Profile"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-zinc-500 group-hover:text-blue-400">
                        <Camera className="h-6 w-6 mb-1" />
                        <span className="text-xs">Upload</span>
                      </div>
                    )}
                    {profilePicture && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                        <Camera className="h-6 w-6 text-white" />
                      </div>
                    )}
                  </button>
                </div>

                {/* Name and Role in a grid */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="fullName" className="text-zinc-400">
                      Full Name
                    </Label>
                    <Input
                      id="fullName"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="John Doe"
                      className="h-12 border-zinc-800 bg-card text-zinc-100 placeholder:text-zinc-600 focus:border-blue-500 focus:ring-blue-500/20"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="jobTitle" className="text-zinc-400">
                      Job Title
                    </Label>
                    <Input
                      id="jobTitle"
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      placeholder="Account Executive"
                      className="h-12 border-zinc-800 bg-card text-zinc-100 placeholder:text-zinc-600 focus:border-blue-500 focus:ring-blue-500/20"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-zinc-400">Country</Label>
                  <Select value={country} onValueChange={setCountry}>
                    <SelectTrigger className="h-12 border-zinc-800 bg-card text-zinc-100 focus:border-blue-500 focus:ring-blue-500/20">
                      <SelectValue placeholder="Select your country" />
                    </SelectTrigger>
                    <SelectContent className="border-zinc-800 bg-card max-h-[280px]">
                      {countries.map((c) => (
                        <SelectItem
                          key={c.id}
                          value={c.id}
                          className="text-zinc-100 focus:bg-zinc-800 focus:text-zinc-100"
                        >
                          {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-3">
                  <Label className="text-zinc-400">Industry</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {industries.map((ind) => (
                      <button
                        key={ind.id}
                        onClick={() => setIndustry(ind.id)}
                        className={cn(
                          "relative flex items-center justify-center rounded-lg border-2 px-3 py-3 text-sm font-medium transition-all duration-200",
                          industry === ind.id
                            ? "border-emerald-500 bg-emerald-500/15 text-emerald-400"
                            : "border-zinc-800 bg-card text-zinc-400 hover:border-zinc-700 hover:text-zinc-300",
                        )}
                      >
                        {ind.label}
                        {industry === ind.id && (
                          <div className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500">
                            <Check className="h-3 w-3 text-white" />
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* How can others reach you? - LinkedIn or Email */}
                <div className="space-y-3">
                  <Label className="text-zinc-400">How can others reach you? (required)</Label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setContactType("linkedin")
                        setContactValue("")
                      }}
                      className={cn(
                        "flex items-center justify-center gap-2 rounded-lg border-2 p-4 transition-all duration-200",
                        contactType === "linkedin"
                          ? "border-blue-500 bg-blue-500/10"
                          : "border-zinc-800 bg-card hover:border-zinc-700",
                      )}
                    >
                      <Linkedin className={cn("h-5 w-5", contactType === "linkedin" ? "text-blue-400" : "text-zinc-500")} />
                      <span className={cn("font-medium", contactType === "linkedin" ? "text-blue-400" : "text-zinc-400")}>
                        LinkedIn
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setContactType("email")
                        setContactValue("")
                      }}
                      className={cn(
                        "flex items-center justify-center gap-2 rounded-lg border-2 p-4 transition-all duration-200",
                        contactType === "email"
                          ? "border-blue-500 bg-blue-500/10"
                          : "border-zinc-800 bg-card hover:border-zinc-700",
                      )}
                    >
                      <Mail className={cn("h-5 w-5", contactType === "email" ? "text-blue-400" : "text-zinc-500")} />
                      <span className={cn("font-medium", contactType === "email" ? "text-blue-400" : "text-zinc-400")}>
                        Email
                      </span>
                    </button>
                  </div>
                  {contactType && (
                    <Input
                      value={contactValue}
                      onChange={(e) => setContactValue(e.target.value)}
                      placeholder={
                        contactType === "linkedin"
                          ? "https://linkedin.com/in/your-profile"
                          : "your@email.com"
                      }
                      className="h-12 border-zinc-800 bg-card text-zinc-100 placeholder:text-zinc-600 focus:border-blue-500 focus:ring-blue-500/20"
                    />
                  )}
                  {contactType && contactValue.trim() && !(contactType === "linkedin" ? isValidLinkedIn(contactValue) : isValidEmail(contactValue)) && (
                    <p className="text-xs text-red-400">
                      {contactType === "linkedin"
                        ? "Enter a valid LinkedIn profile URL (e.g. https://linkedin.com/in/username)"
                        : "Enter a valid email address"}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-8 flex justify-end">
                <Button
                  onClick={handleNext}
                  disabled={!canProceedStep1}
                  className="h-12 bg-blue-500 px-8 text-white hover:bg-blue-600 disabled:opacity-50"
                >
                  Next
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </StepWrapper>
          )}

          {step === 2 && (
            <StepWrapper key="step2">
              <div className="mb-8 text-center">
                <h1 className="mb-2 text-2xl font-semibold text-zinc-100">What are you selling?</h1>
                <p className="text-zinc-500">Our AI will generate custom objections based on your specific offer</p>
              </div>

              <div className="space-y-6">
                <div className="space-y-3">
                  <Label className="text-zinc-400">Type of Sale</Label>
                  <div className="grid grid-cols-2 gap-3">
                    {saleTypes.map((type) => (
                      <button
                        key={type.id}
                        onClick={() => setSaleType(type.id as "product" | "service")}
                        className={cn(
                          "flex items-center justify-center gap-2 rounded-lg border-2 p-4 transition-all duration-200",
                          saleType === type.id
                            ? "border-blue-500 bg-blue-500/10"
                            : "border-zinc-800 bg-card hover:border-zinc-700",
                        )}
                      >
                        <div
                          className={cn(
                            "flex h-5 w-5 items-center justify-center rounded-full border-2",
                            saleType === type.id ? "border-blue-500 bg-blue-500" : "border-zinc-600",
                          )}
                        >
                          {saleType === type.id && <div className="h-2 w-2 rounded-full bg-white" />}
                        </div>
                        <span className={cn("font-medium", saleType === type.id ? "text-blue-400" : "text-zinc-300")}>
                          {type.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <Label className="text-zinc-400">Deal Size</Label>
                  <div className="space-y-2">
                    {dealSizes.map((size) => (
                      <button
                        key={size.id}
                        onClick={() => setDealSize(size.id as "high" | "mid" | "low")}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-lg border-2 p-4 transition-all duration-200 text-left",
                          dealSize === size.id
                            ? "border-emerald-500 bg-emerald-500/10"
                            : "border-zinc-800 bg-card hover:border-zinc-700",
                        )}
                      >
                        <div
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                            dealSize === size.id ? "border-emerald-500 bg-emerald-500" : "border-zinc-600",
                          )}
                        >
                          {dealSize === size.id && <div className="h-2 w-2 rounded-full bg-white" />}
                        </div>
                        <div>
                          <span
                            className={cn(
                              "font-medium block",
                              dealSize === size.id ? "text-emerald-400" : "text-zinc-300",
                            )}
                          >
                            {size.label}
                          </span>
                          <span className="text-xs text-zinc-500">{size.description}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-zinc-400">Describe what you sell in detail</Label>
                  <Textarea
                    value={productDescription}
                    onChange={(e) => setProductDescription(e.target.value)}
                    placeholder="E.g., 'I sell a $50k AI marketing tool to CMOs that replaces agencies...'"
                    className="min-h-[140px] resize-none border-zinc-700 bg-muted text-zinc-100 placeholder:text-zinc-500 focus:border-blue-500 focus:ring-blue-500/20"
                  />
                  <p className="text-xs text-zinc-500">
                    The AI will use this to generate specific objections. Be as descriptive as possible.
                  </p>
                </div>
              </div>

              {isCompleting && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-6 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center"
                >
                  <div className="mb-4 flex items-center justify-center gap-2">
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1, repeat: Number.POSITIVE_INFINITY, ease: "linear" }}
                    >
                      <Sparkles className="h-5 w-5 text-emerald-400" />
                    </motion.div>
                    <span className="font-medium text-emerald-400">{completingText}</span>
                  </div>
                  <div className="flex items-center justify-center gap-1">
                    {[0, 1, 2].map((i) => (
                      <motion.div
                        key={i}
                        className="h-2 w-2 rounded-full bg-emerald-400"
                        animate={{ opacity: [0.3, 1, 0.3] }}
                        transition={{
                          duration: 1,
                          repeat: Number.POSITIVE_INFINITY,
                          delay: i * 0.2,
                        }}
                      />
                    ))}
                  </div>
                </motion.div>
              )}

              <div className="mt-8 flex justify-between">
                <Button
                  onClick={handleBack}
                  variant="ghost"
                  disabled={isCompleting}
                  className="h-12 px-6 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 disabled:opacity-50"
                >
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back
                </Button>
                <Button
                  onClick={handleCompleteSetup}
                  disabled={!canComplete || isCompleting}
                  className="h-12 bg-emerald-500 px-8 text-white hover:bg-emerald-600 disabled:opacity-50"
                >
                  <Sparkles className="mr-2 h-4 w-4" />
                  Complete Setup
                </Button>
              </div>
            </StepWrapper>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

function StepWrapper({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.3 }}
    >
      {children}
    </motion.div>
  )
}
