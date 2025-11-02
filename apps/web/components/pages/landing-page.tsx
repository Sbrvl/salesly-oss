"use client"

import { motion } from "framer-motion"
import Image from "next/image"
import {
  ArrowRight,
  Menu,
  Mic,
  Brain,
  ListChecks,
  Sparkles,
  Trophy,
  Zap,
  Check,
  TrendingDown,
  RefreshCw,
  Target,
  Users,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { LandingLeaderboardSection } from "@/components/landing-leaderboard-section"
import { useState, useEffect } from "react"

interface LandingPageProps {
  onGetStarted: () => void
  onSignIn: () => void
}

const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5 },
}

const staggerContainer = {
  animate: {
    transition: {
      staggerChildren: 0.1,
    },
  },
}

type TabType = "HOME" | "FEATURES" | "METHODOLOGY" | "LEADERBOARD" | "PRICING"

export function LandingPage({ onGetStarted, onSignIn }: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<TabType>("HOME")
  const [isYearly, setIsYearly] = useState(false)
  const [waveformBarHeights, setWaveformBarHeights] = useState<number[]>([])

  // Generate stable waveform heights
  const waveformHeights = Array.from({ length: 40 }, (_, i) => {
    // Use index for consistent pseudo-random heights
    const seed = Math.sin(i * 0.5) * 100
    return Math.abs(seed) % 60 + 20
  })

  // Generate random heights for waveform bars after mount (client-side only)
  useEffect(() => {
    setWaveformBarHeights(
      Array.from({ length: 20 }, () => Math.random() * 24 + 8)
    )
  }, [])

  const handleLogoClick = () => {
    setActiveTab("HOME")
    setMobileMenuOpen(false)
  }

  const handleNavClick = (tab: TabType) => {
    setActiveTab(tab)
    setMobileMenuOpen(false)
  }

  return (
    <div className="min-h-screen bg-background text-zinc-100">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 border-b border-zinc-800/50 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <button onClick={handleLogoClick} className="flex items-center gap-3 cursor-pointer">
            <div className="flex h-12 w-12 items-center justify-center">
              <Image
                src="/Gemini_Generated_Image_clvb2eclvb2eclvb.png"
                alt="Salesly logo"
                width={48}
                height={48}
                className="h-12 w-12 mix-blend-multiply dark:mix-blend-screen"
                priority
              />
            </div>
            <span className="text-lg font-semibold tracking-tight">Salesly</span>
          </button>

          <div className="hidden items-center gap-8 md:flex">
            <button
              onClick={() => handleNavClick("FEATURES")}
              className={`text-sm transition-colors ${activeTab === "FEATURES" ? "text-zinc-100" : "text-zinc-400 hover:text-zinc-100"}`}
            >
              Features
            </button>
            <button
              onClick={() => handleNavClick("METHODOLOGY")}
              className={`text-sm transition-colors ${activeTab === "METHODOLOGY" ? "text-zinc-100" : "text-zinc-400 hover:text-zinc-100"}`}
            >
              Methodology
            </button>
            <button
              onClick={() => handleNavClick("LEADERBOARD")}
              className={`text-sm transition-colors ${activeTab === "LEADERBOARD" ? "text-zinc-100" : "text-zinc-400 hover:text-zinc-100"}`}
            >
              Leaderboard
            </button>
            <button
              onClick={() => handleNavClick("PRICING")}
              className={`text-sm transition-colors ${activeTab === "PRICING" ? "text-zinc-100" : "text-zinc-400 hover:text-zinc-100"}`}
            >
              Pricing
            </button>
          </div>

          {/* Desktop CTAs */}
          <div className="hidden items-center gap-3 md:flex">
            <Button variant="ghost" onClick={onSignIn} className="text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800">
              Sign In
            </Button>
            <Button
              onClick={onGetStarted}
              className="relative bg-blue-600 text-white hover:bg-blue-500 shadow-[0_0_20px_rgba(59,130,246,0.5)] transition-all hover:shadow-[0_0_30px_rgba(59,130,246,0.7)]"
            >
              Get Started
            </Button>
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-800 md:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>

        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="border-t border-zinc-800 bg-background px-6 py-4 md:hidden"
          >
            <div className="flex flex-col gap-4">
              <button onClick={() => handleNavClick("FEATURES")} className="text-sm text-zinc-400 text-left">
                Features
              </button>
              <button onClick={() => handleNavClick("METHODOLOGY")} className="text-sm text-zinc-400 text-left">
                Methodology
              </button>
              <button onClick={() => handleNavClick("LEADERBOARD")} className="text-sm text-zinc-400 text-left">
                Leaderboard
              </button>
              <button onClick={() => handleNavClick("PRICING")} className="text-sm text-zinc-400 text-left">
                Pricing
              </button>
              <div className="flex gap-3 pt-4 border-t border-zinc-800">
                <Button variant="ghost" onClick={onSignIn} className="flex-1 text-zinc-400">
                  Sign In
                </Button>
                <Button onClick={onGetStarted} className="flex-1 bg-blue-600">
                  Get Started
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </nav>

      {activeTab === "HOME" && (
        <>
          {/* Hero Section */}
          <section className="relative pt-32 pb-20 md:pt-40 md:pb-32">
            {/* Background Glow */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
              <div className="absolute top-1/4 left-1/2 -translate-x-1/2 h-[500px] w-[800px] rounded-full bg-blue-500/10 blur-[120px]" />
              <div className="absolute top-1/3 left-1/3 h-[300px] w-[400px] rounded-full bg-emerald-500/10 blur-[100px]" />
            </div>

            <div className="relative mx-auto max-w-6xl px-6">
              <motion.div
                variants={staggerContainer}
                initial="initial"
                animate="animate"
                className="flex flex-col items-center text-center"
              >
                {/* Badge */}
                <motion.div
                  variants={fadeInUp}
                  className="mb-6 inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/50 px-4 py-1.5 text-sm"
                >
                  <Sparkles className="h-4 w-4 text-emerald-400" />
                  <span className="text-zinc-400">AI-Powered Sales Training</span>
                </motion.div>

                {/* Headline */}
                <motion.h1
                  variants={fadeInUp}
                  className="max-w-4xl text-4xl font-bold tracking-tight text-balance md:text-6xl lg:text-7xl"
                >
                  Stop Losing Deals to{" "}
                  <span className="bg-gradient-to-r from-blue-400 to-emerald-400 bg-clip-text text-transparent">
                    Silence.
                  </span>
                </motion.h1>

                {/* Subheadline */}
                <motion.p variants={fadeInUp} className="mt-6 max-w-2xl text-lg text-zinc-400 text-balance md:text-xl">
                  The daily practice arena for high-performing sales teams. Master objections, refine your pitch, and
                  climb the global leaderboard—powered by AI.
                </motion.p>

                {/* CTA */}
                <motion.div variants={fadeInUp} className="mt-10">
                  <Button
                    onClick={onGetStarted}
                    size="lg"
                    className="h-14 px-8 text-base bg-blue-600 text-white hover:bg-blue-500 shadow-[0_0_30px_rgba(59,130,246,0.5)] transition-all hover:shadow-[0_0_40px_rgba(59,130,246,0.7)]"
                  >
                    Start Practicing Now
                    <ArrowRight className="ml-2 h-5 w-5" />
                  </Button>
                </motion.div>

                {/* IDE Preview */}
                <motion.div variants={fadeInUp} className="mt-16 w-full max-w-4xl">
                  <div
                    className="relative rounded-xl border border-zinc-800 bg-zinc-900/50 p-2 shadow-2xl"
                    style={{
                      transform: "perspective(1000px) rotateX(5deg)",
                      boxShadow: "0 0 60px rgba(59,130,246,0.15), 0 0 100px rgba(16,185,129,0.1)",
                    }}
                  >
                    {/* Window Controls */}
                    <div className="flex items-center gap-2 px-4 py-3 border-b border-zinc-800">
                      <div className="h-3 w-3 rounded-full bg-zinc-700" />
                      <div className="h-3 w-3 rounded-full bg-zinc-700" />
                      <div className="h-3 w-3 rounded-full bg-zinc-700" />
                      <span className="ml-4 text-xs text-zinc-500">Salesly — Problem #42: The Budget Objection</span>
                    </div>

                    {/* Mock IDE Content */}
                    <div className="flex h-[300px] md:h-[400px]">
                      {/* Left Panel */}
                      <div className="flex-1 border-r border-zinc-800 p-4">
                        <div className="mb-4 flex items-center gap-2">
                          <span className="rounded bg-amber-500/20 px-2 py-0.5 text-xs font-medium text-amber-400">
                            Medium
                          </span>
                          <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-400">
                            Budget Objections
                          </span>
                        </div>
                        <div className="space-y-2">
                          <div className="h-4 w-3/4 rounded bg-zinc-800" />
                          <div className="h-4 w-full rounded bg-zinc-800" />
                          <div className="h-4 w-5/6 rounded bg-zinc-800" />
                          <div className="h-4 w-2/3 rounded bg-zinc-800" />
                        </div>
                        <div className="mt-6 rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
                          <div className="mb-2 text-xs font-medium text-emerald-400">DO</div>
                          <div className="space-y-1">
                            <div className="h-3 w-full rounded bg-zinc-800" />
                            <div className="h-3 w-4/5 rounded bg-zinc-800" />
                          </div>
                        </div>
                      </div>

                      {/* Right Panel - Voice IDE */}
                      <div className="flex flex-1 flex-col items-center justify-center p-4">
                        <div className="relative">
                          <div className="absolute inset-0 animate-ping rounded-full bg-blue-500/20" />
                          <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-blue-500/20 ring-2 ring-blue-500/50">
                            <Mic className="h-8 w-8 text-blue-400" />
                          </div>
                        </div>
                        <p className="mt-4 text-sm text-zinc-500">Click to record your pitch</p>
                        <div className="mt-6 flex items-center gap-1">
                          {waveformBarHeights.length > 0 ? (
                            waveformBarHeights.map((height, i) => (
                              <div
                                key={i}
                                className="w-1 rounded-full bg-zinc-700"
                                style={{ height: `${height}px` }}
                              />
                            ))
                          ) : (
                            // Placeholder during SSR/initial render
                            Array.from({ length: 20 }).map((_, i) => (
                              <div
                                key={i}
                                className="w-1 rounded-full bg-zinc-700"
                                style={{ height: `12px` }}
                              />
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            </div>
          </section>

          {/* Trust Strip - Infinite Marquee */}
          <section className="border-y border-zinc-800/50 bg-zinc-900/30 py-10 overflow-hidden">
            <div className="mx-auto max-w-6xl px-6">
              <p className="mb-8 text-xs font-semibold tracking-widest text-zinc-500">TRUSTED BY TOP SALES TEAMS AT</p>
            </div>

            {/* Marquee container with fade mask */}
            <div
              className="relative"
              style={{
                maskImage: "linear-gradient(to right, transparent, black 10%, black 90%, transparent)",
                WebkitMaskImage: "linear-gradient(to right, transparent, black 10%, black 90%, transparent)",
              }}
            >
              <div className="flex animate-marquee">
                {/* First set of logos */}
                {[
                  "Acme Corp",
                  "GlobalBank",
                  "TechFlow",
                  "Salesforce",
                  "HubSpot",
                  "Oracle",
                  "Gong",
                  "Outreach",
                  "ZoomInfo",
                  "Stripe",
                ].map((company) => (
                  <div key={`first-${company}`} className="flex-shrink-0 px-8 md:px-12">
                    <span className="text-xl md:text-2xl font-semibold text-zinc-500/60 transition-all duration-300 hover:text-zinc-300 whitespace-nowrap cursor-default">
                      {company}
                    </span>
                  </div>
                ))}
                {/* Duplicated set for seamless loop */}
                {[
                  "Acme Corp",
                  "GlobalBank",
                  "TechFlow",
                  "Salesforce",
                  "HubSpot",
                  "Oracle",
                  "Gong",
                  "Outreach",
                  "ZoomInfo",
                  "Stripe",
                ].map((company) => (
                  <div key={`second-${company}`} className="flex-shrink-0 px-8 md:px-12">
                    <span className="text-xl md:text-2xl font-semibold text-zinc-500/60 transition-all duration-300 hover:text-zinc-300 whitespace-nowrap cursor-default">
                      {company}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* How It Works */}
          <section className="py-20 md:py-32">
            <div className="mx-auto max-w-6xl px-6">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5 }}
                className="text-center"
              >
                <h2 className="text-3xl font-bold tracking-tight md:text-4xl">How It Works</h2>
                <p className="mt-4 text-zinc-400">Three steps to becoming objection-proof</p>
              </motion.div>

              <div className="mt-16 grid gap-8 md:grid-cols-3">
                {[
                  {
                    icon: ListChecks,
                    title: "Choose Your Battle",
                    description: "Select from 500+ real-world objections categorized by industry and difficulty.",
                    color: "blue",
                  },
                  {
                    icon: Mic,
                    title: "Record Your Pitch",
                    description: "Voice-first simulation. No typing. React in real-time just like a real cold call.",
                    color: "emerald",
                  },
                  {
                    icon: Brain,
                    title: "Get AI Graded",
                    description: "Instant feedback on tonality, empathy, and closing logic.",
                    color: "amber",
                  },
                ].map((step, index) => (
                  <motion.div
                    key={step.title}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5, delay: index * 0.1 }}
                    className="group relative rounded-2xl border border-zinc-800 bg-zinc-900/50 p-8 transition-all hover:border-zinc-700 hover:bg-zinc-900"
                  >
                    <div
                      className={`mb-6 inline-flex h-12 w-12 items-center justify-center rounded-xl ${
                        step.color === "blue"
                          ? "bg-blue-500/20 text-blue-400"
                          : step.color === "emerald"
                            ? "bg-emerald-500/20 text-emerald-400"
                            : "bg-amber-500/20 text-amber-400"
                      }`}
                    >
                      <step.icon className="h-6 w-6" />
                    </div>
                    <div className="mb-2 text-sm font-medium text-zinc-500">Step {index + 1}</div>
                    <h3 className="mb-3 text-xl font-semibold">{step.title}</h3>
                    <p className="text-zinc-400">{step.description}</p>
                  </motion.div>
                ))}
              </div>
            </div>
          </section>

          {/* Gamification Teaser */}
          <section className="py-20 md:py-32 bg-zinc-900/30">
            <div className="mx-auto max-w-6xl px-6">
              <div className="flex flex-col items-center gap-12 lg:flex-row lg:gap-20">
                {/* Text Content */}
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5 }}
                  className="flex-1 text-center lg:text-left"
                >
                  <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
                    Compete with the top 1% of SDRs in your industry.
                  </h2>
                  <p className="mt-4 text-lg text-zinc-400">
                    Track your progress, earn achievements, and climb the global leaderboard. Sales is a competitive
                    sport—train like it.
                  </p>
                  <div className="mt-8 flex flex-wrap justify-center gap-4 lg:justify-start">
                    <div className="flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900 px-4 py-2">
                      <Trophy className="h-4 w-4 text-amber-400" />
                      <span className="text-sm">Global Rankings</span>
                    </div>
                    <div className="flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900 px-4 py-2">
                      <Sparkles className="h-4 w-4 text-emerald-400" />
                      <span className="text-sm">Daily Streaks</span>
                    </div>
                    <div className="flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900 px-4 py-2">
                      <Zap className="h-4 w-4 text-blue-400" />
                      <span className="text-sm">Achievements</span>
                    </div>
                  </div>
                </motion.div>

                {/* Leaderboard Card */}
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5 }}
                  className="w-full max-w-sm"
                >
                  <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-6 shadow-xl">
                    <div className="mb-4 flex items-center justify-between">
                      <span className="font-semibold">Top Performers</span>
                      <span className="text-xs text-zinc-500">This Week</span>
                    </div>
                    <div className="space-y-3">
                      {[
                        { rank: 1, name: "Sarah Chen", score: 2847, avatar: "SC" },
                        { rank: 2, name: "Marcus Johnson", score: 2654, avatar: "MJ" },
                        { rank: 3, name: "Emily Rodriguez", score: 2512, avatar: "ER" },
                      ].map((user, index) => (
                        <div
                          key={user.rank}
                          className={`flex items-center gap-3 rounded-xl p-3 ${
                            index === 0 ? "bg-amber-500/10 border border-amber-500/20" : "bg-zinc-800/50"
                          }`}
                        >
                          <div
                            className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${
                              index === 0
                                ? "bg-amber-500 text-zinc-900"
                                : index === 1
                                  ? "bg-zinc-400 text-zinc-900"
                                  : "bg-amber-700 text-zinc-100"
                            }`}
                          >
                            {user.rank}
                          </div>
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-700 text-xs font-medium">
                            {user.avatar}
                          </div>
                          <div className="flex-1">
                            <div className="text-sm font-medium">{user.name}</div>
                          </div>
                          <div className="text-sm font-semibold text-emerald-400">{user.score.toLocaleString()}</div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 border-t border-zinc-800 pt-4">
                      <div className="flex items-center gap-3 rounded-xl bg-blue-500/10 border border-blue-500/20 p-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-500/20 text-sm font-bold text-blue-400">
                          42
                        </div>
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-700 text-xs font-medium">
                          You
                        </div>
                        <div className="flex-1">
                          <div className="text-sm font-medium">Your Position</div>
                        </div>
                        <div className="text-sm font-semibold text-blue-400">1,247</div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </div>
            </div>
          </section>
        </>
      )}

      {activeTab === "LEADERBOARD" && (
        <section className="pt-32 pb-20 md:pt-40">
          <div className="mx-auto max-w-6xl px-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="text-center mb-12"
            >
              <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Leaderboard</h1>
              <p className="mt-4 text-xl text-zinc-400">See how you rank against other sales professionals</p>
            </motion.div>
            <LandingLeaderboardSection compact={false} />
          </div>
        </section>
      )}

      {activeTab === "FEATURES" && (
        <section className="pt-32 pb-20 md:pt-40">
          <div className="mx-auto max-w-7xl px-6">
            {/* Headline */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="text-center mb-16"
            >
              <h1 className="text-4xl font-bold tracking-tight md:text-5xl lg:text-6xl text-balance">
                Everything you need to close the deal.
              </h1>
            </motion.div>

            {/* Bento Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 grid-rows-[auto_auto]">
              {/* Card A: Real-Time Voice Analysis - Large, spans 2 cols */}
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, delay: 0.1 }}
                className="md:col-span-2 rounded-xl border border-zinc-800 bg-zinc-900 p-8 transition-all duration-300 hover:border-blue-500/50"
              >
                <div className="flex flex-col h-full">
                  <h2 className="text-2xl font-semibold mb-4">Real-Time Voice Analysis</h2>
                  <p className="text-zinc-400 mb-6">
                    Our AI listens to your tonality, pacing, and filler words in real-time.
                  </p>
                  {/* Glowing Audio Waveform */}
                  <div className="flex-1 flex items-end justify-center gap-1.5 py-8">
                    {waveformHeights.map((height, i) => {
                      const delay = (i * 0.05) % 0.5
                      return (
                        <div
                          key={i}
                          className="w-2 rounded-full bg-gradient-to-t from-blue-500 to-blue-400"
                          style={{
                            height: `${height}%`,
                            animation: `waveform 1.5s ease-in-out infinite`,
                            animationDelay: `${delay}s`,
                            boxShadow: "0 0 10px rgba(59, 130, 246, 0.5), 0 0 20px rgba(59, 130, 246, 0.3)",
                          }}
                        />
                      )
                    })}
                  </div>
                </div>
              </motion.div>

              {/* Card B: The Scenario Library - Tall, vertical */}
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className="md:row-span-2 rounded-xl border border-zinc-800 bg-zinc-900 p-6 transition-all duration-300 hover:border-blue-500/50 overflow-hidden"
              >
                <h2 className="text-xl font-semibold mb-4">The Scenario Library</h2>
                {/* Scrolling list of objection tags */}
                <div className="h-full overflow-hidden relative">
                  <div className="animate-scroll space-y-3">
                    {[
                      "Price",
                      "Competitor",
                      "Ghosting",
                      "Budget",
                      "Timing",
                      "Authority",
                      "Need",
                      "Objection",
                      "Follow-up",
                      "Negotiation",
                      "Closure",
                      "Rejection",
                    ]
                      .concat([
                        "Price",
                        "Competitor",
                        "Ghosting",
                        "Budget",
                        "Timing",
                        "Authority",
                        "Need",
                        "Objection",
                        "Follow-up",
                        "Negotiation",
                        "Closure",
                        "Rejection",
                      ])
                      .map((tag, i) => (
                        <div
                          key={i}
                          className="px-3 py-2 rounded-lg bg-zinc-800/50 border border-zinc-700/50 text-sm text-zinc-300"
                        >
                          {tag}
                        </div>
                      ))}
                  </div>
                </div>
              </motion.div>

              {/* Card C: Global Leaderboards - Standard */}
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, delay: 0.3 }}
                className="rounded-xl border border-zinc-800 bg-zinc-900 p-6 transition-all duration-300 hover:border-blue-500/50"
              >
                <div className="flex items-center gap-3 mb-4">
                  <Trophy className="h-6 w-6 text-amber-400" />
                  <h2 className="text-xl font-semibold">Global Leaderboards</h2>
                </div>
                <div className="space-y-3">
                  {[
                    { rank: 1, name: "Sarah Chen", score: 2847 },
                    { rank: 2, name: "Marcus J.", score: 2654 },
                    { rank: 3, name: "Emily R.", score: 2512 },
                  ].map((user) => (
                    <div key={user.rank} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center ${
                            user.rank === 1
                              ? "bg-amber-500 text-zinc-900"
                              : user.rank === 2
                                ? "bg-zinc-400 text-zinc-900"
                                : "bg-amber-700 text-zinc-100"
                          }`}
                        >
                          {user.rank}
                        </span>
                        <span className="text-sm text-zinc-300">{user.name}</span>
                      </div>
                      <span className="text-sm font-semibold text-emerald-400">{user.score}</span>
                    </div>
                  ))}
                </div>
              </motion.div>

              {/* Card D: Custom Personas - Standard */}
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, delay: 0.4 }}
                className="rounded-xl border border-zinc-800 bg-zinc-900 p-6 transition-all duration-300 hover:border-blue-500/50"
              >
                <div className="flex items-center gap-3 mb-4">
                  <Users className="h-6 w-6 text-blue-400" />
                  <h2 className="text-xl font-semibold">Custom Personas</h2>
                </div>
                <p className="text-zinc-400 text-sm">
                  Practice against a CFO, an Engineer, or a Marketing Director.
                </p>
              </motion.div>
            </div>
          </div>
        </section>
      )}

      {activeTab === "METHODOLOGY" && (
        <section className="pt-32 pb-20 md:pt-40">
          <div className="mx-auto max-w-5xl px-6">
            {/* Header */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="text-center mb-20"
            >
              <span className="inline-block mb-4 text-sm font-medium text-emerald-400 tracking-wider uppercase">
                The Science
              </span>
              <h1 className="text-4xl font-bold tracking-tight md:text-5xl lg:text-6xl text-balance">
                Why Salesly Actually Works
              </h1>
              <p className="mt-6 text-xl text-zinc-400 max-w-2xl mx-auto">
                We built our methodology on cognitive science, not sales guru wisdom.
              </p>
            </motion.div>

            {/* Section 1: The Forgetting Curve - Text Left, Graph Right */}
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="flex flex-col lg:flex-row items-center gap-12 lg:gap-20 mb-32"
            >
              <div className="flex-1 lg:pr-8">
                <div className="inline-flex items-center gap-2 mb-4 text-sm font-medium text-amber-400">
                  <TrendingDown className="h-4 w-4" />
                  <span>The Problem</span>
                </div>
                <h2 className="text-3xl font-bold tracking-tight md:text-4xl mb-6">The Forgetting Curve</h2>
                <p className="text-lg text-zinc-400 leading-relaxed mb-6">
                  Within one hour of reading a sales book, you forget{" "}
                  <span className="text-zinc-100 font-semibold">50% of the content</span>. After 24 hours, you&apos;ve
                  lost 70%. By the end of the week, <span className="text-zinc-100 font-semibold">90% is gone</span>.
                </p>
                <p className="text-lg text-zinc-400 leading-relaxed">
                  This is why traditional sales training fails. Passive consumption doesn&apos;t create neural pathways.
                  Your brain needs to <span className="text-zinc-100 font-semibold">actively retrieve</span> information
                  to store it permanently.
                </p>
              </div>
              <div className="flex-1 w-full">
                {/* Mock Forgetting Curve Graph */}
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6">
                  <div className="flex items-center justify-between mb-4 text-sm text-zinc-500">
                    <span>Memory Retention</span>
                    <span>Time</span>
                  </div>
                  <div className="relative h-[200px]">
                    {/* Y-axis labels */}
                    <div className="absolute left-0 top-0 h-full flex flex-col justify-between text-xs text-zinc-600">
                      <span>100%</span>
                      <span>50%</span>
                      <span>0%</span>
                    </div>
                    {/* Graph area */}
                    <div className="ml-10 h-full relative">
                      {/* Grid lines */}
                      <div className="absolute inset-0 flex flex-col justify-between">
                        <div className="border-b border-zinc-800" />
                        <div className="border-b border-zinc-800" />
                        <div className="border-b border-zinc-800" />
                      </div>
                      {/* Curve - SVG */}
                      <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none">
                        <defs>
                          <linearGradient id="curveGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                            <stop offset="0%" stopColor="rgb(239, 68, 68)" stopOpacity="0.3" />
                            <stop offset="100%" stopColor="rgb(239, 68, 68)" stopOpacity="0" />
                          </linearGradient>
                        </defs>
                        <path
                          d="M 0 10 Q 50 80, 100 120 T 200 160 T 300 175 L 300 200 L 0 200 Z"
                          fill="url(#curveGradient)"
                          className="w-full h-full"
                          style={{ transform: "scale(1.2, 1)" }}
                        />
                        <path
                          d="M 0 10 Q 50 80, 100 120 T 200 160 T 300 175"
                          fill="none"
                          stroke="rgb(239, 68, 68)"
                          strokeWidth="3"
                          className="w-full h-full"
                          style={{ transform: "scale(1.2, 1)" }}
                        />
                      </svg>
                      {/* X-axis labels */}
                      <div className="absolute bottom-0 left-0 right-0 flex justify-between text-xs text-zinc-600 transform translate-y-6">
                        <span>1 hr</span>
                        <span>1 day</span>
                        <span>1 week</span>
                        <span>1 month</span>
                      </div>
                    </div>
                  </div>
                  <p className="mt-8 text-center text-sm text-red-400">Passive learning leads to rapid decay</p>
                </div>
              </div>
            </motion.div>

            {/* Section 2: Active Recall - Image Left, Text Right */}
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="flex flex-col lg:flex-row-reverse items-center gap-12 lg:gap-20 mb-32"
            >
              <div className="flex-1 lg:pl-8">
                <div className="inline-flex items-center gap-2 mb-4 text-sm font-medium text-emerald-400">
                  <Brain className="h-4 w-4" />
                  <span>The Solution</span>
                </div>
                <h2 className="text-3xl font-bold tracking-tight md:text-4xl mb-6">Active Recall</h2>
                <p className="text-lg text-zinc-400 leading-relaxed mb-6">
                  When you <span className="text-zinc-100 font-semibold">actively retrieve</span> information from
                  memory (instead of passively re-reading it), you strengthen the neural connections by up to{" "}
                  <span className="text-zinc-100 font-semibold">300%</span>.
                </p>
                <p className="text-lg text-zinc-400 leading-relaxed">
                  This is why Salesly forces you to{" "}
                  <span className="text-zinc-100 font-semibold">speak your responses</span> instead of selecting from
                  multiple choice. Your brain must actively construct the answer, creating durable memory traces.
                </p>
              </div>
              <div className="flex-1 w-full">
                {/* Brain Icon Visualization */}
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-8 flex flex-col items-center justify-center">
                  <div className="relative">
                    {/* Animated rings */}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div
                        className="h-32 w-32 rounded-full border border-emerald-500/20 animate-ping"
                        style={{ animationDuration: "3s" }}
                      />
                    </div>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div
                        className="h-40 w-40 rounded-full border border-emerald-500/10 animate-ping"
                        style={{ animationDuration: "4s" }}
                      />
                    </div>
                    {/* Brain icon */}
                    <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-emerald-500/20 ring-4 ring-emerald-500/30">
                      <Brain className="h-12 w-12 text-emerald-400" />
                    </div>
                  </div>
                  <div className="mt-8 text-center">
                    <p className="text-2xl font-bold text-emerald-400">+300%</p>
                    <p className="text-sm text-zinc-500">Memory Strength</p>
                  </div>
                  {/* Neural connection lines */}
                  <div className="mt-6 flex gap-4">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="flex flex-col items-center gap-1">
                        <div className="h-8 w-0.5 bg-gradient-to-b from-emerald-500/50 to-transparent" />
                        <div className="h-2 w-2 rounded-full bg-emerald-500/50" />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Section 3: Spaced Repetition - Text Left, Visual Right */}
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="flex flex-col lg:flex-row items-center gap-12 lg:gap-20 mb-32"
            >
              <div className="flex-1 lg:pr-8">
                <div className="inline-flex items-center gap-2 mb-4 text-sm font-medium text-blue-400">
                  <RefreshCw className="h-4 w-4" />
                  <span>The System</span>
                </div>
                <h2 className="text-3xl font-bold tracking-tight md:text-4xl mb-6">Spaced Repetition</h2>
                <p className="text-lg text-zinc-400 leading-relaxed mb-6">
                  Salesly tracks which objections you struggle with and{" "}
                  <span className="text-zinc-100 font-semibold">automatically resurfaces them</span> at optimal
                  intervals—just before you&apos;re about to forget.
                </p>
                <p className="text-lg text-zinc-400 leading-relaxed">
                  This algorithm, called <span className="text-zinc-100 font-semibold">spaced repetition</span>, is the
                  same system used by medical students to memorize thousands of facts. We&apos;ve adapted it for sales.
                </p>
              </div>
              <div className="flex-1 w-full">
                {/* Spaced Repetition Timeline */}
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6">
                  <div className="space-y-4">
                    {[
                      { day: "Day 1", label: "First Practice", active: true },
                      { day: "Day 3", label: "Review #1", active: true },
                      { day: "Day 7", label: "Review #2", active: true },
                      { day: "Day 14", label: "Review #3", active: false },
                      { day: "Day 30", label: "Mastered", active: false },
                    ].map((item, index) => (
                      <div key={item.day} className="flex items-center gap-4">
                        <div className="w-16 text-right text-sm text-zinc-500">{item.day}</div>
                        <div className="relative flex items-center">
                          <div className={`h-4 w-4 rounded-full ${item.active ? "bg-blue-500" : "bg-zinc-700"}`} />
                          {index < 4 && <div className="absolute left-1.5 top-4 h-8 w-0.5 bg-zinc-800" />}
                        </div>
                        <div className={`text-sm ${item.active ? "text-zinc-100" : "text-zinc-500"}`}>{item.label}</div>
                        {item.active && (
                          <div className="ml-auto">
                            <Check className="h-4 w-4 text-emerald-400" />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  <p className="mt-6 text-center text-sm text-blue-400">Optimal intervals for permanent retention</p>
                </div>
              </div>
            </motion.div>

            {/* Section 4: Simulation - Visual Left, Text Right */}
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="flex flex-col lg:flex-row-reverse items-center gap-12 lg:gap-20 mb-20"
            >
              <div className="flex-1 lg:pl-8">
                <div className="inline-flex items-center gap-2 mb-4 text-sm font-medium text-amber-400">
                  <Target className="h-4 w-4" />
                  <span>The Edge</span>
                </div>
                <h2 className="text-3xl font-bold tracking-tight md:text-4xl mb-6">Simulation Over Theory</h2>
                <p className="text-lg text-zinc-400 leading-relaxed mb-6">
                  Fighter pilots don&apos;t learn to fly by reading manuals. They log{" "}
                  <span className="text-zinc-100 font-semibold">hundreds of hours in simulators</span> before ever
                  touching a real aircraft.
                </p>
                <p className="text-lg text-zinc-400 leading-relaxed">
                  Sales objections require the same approach. When a prospect says &quot;it&apos;s too expensive,&quot;
                  you don&apos;t have time to think. Your response must be{" "}
                  <span className="text-zinc-100 font-semibold">automatic</span>. Salesly makes it automatic.
                </p>
              </div>
              <div className="flex-1 w-full">
                {/* Simulation Stats */}
                <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="rounded-xl bg-zinc-800/50 p-4 text-center">
                      <p className="text-3xl font-bold text-amber-400">500+</p>
                      <p className="text-sm text-zinc-500">Real Objections</p>
                    </div>
                    <div className="rounded-xl bg-zinc-800/50 p-4 text-center">
                      <p className="text-3xl font-bold text-emerald-400">12</p>
                      <p className="text-sm text-zinc-500">Industries</p>
                    </div>
                    <div className="rounded-xl bg-zinc-800/50 p-4 text-center">
                      <p className="text-3xl font-bold text-blue-400">3</p>
                      <p className="text-sm text-zinc-500">Difficulty Levels</p>
                    </div>
                    <div className="rounded-xl bg-zinc-800/50 p-4 text-center">
                      <p className="text-3xl font-bold text-zinc-100">AI</p>
                      <p className="text-sm text-zinc-500">Powered Feedback</p>
                    </div>
                  </div>
                  <div className="mt-6">
                    <Button
                      onClick={onGetStarted}
                      className="w-full bg-amber-500 text-zinc-900 hover:bg-amber-400 font-semibold"
                    >
                      Start Your First Simulation
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>
      )}

      {activeTab === "PRICING" && (
        <section className="pt-32 pb-20 md:pt-40">
          <div className="mx-auto max-w-5xl px-6">
            {/* Header */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="text-center mb-12"
            >
              <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Simple, Transparent Pricing</h1>
              <p className="mt-4 text-xl text-zinc-400">
                Start free. Upgrade when you&apos;re ready to close more deals.
              </p>

              <div className="mt-8 inline-flex items-center gap-3 rounded-full border border-zinc-800 bg-zinc-900/50 p-1">
                <button
                  onClick={() => setIsYearly(false)}
                  className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
                    !isYearly ? "bg-zinc-100 text-zinc-900" : "text-zinc-400 hover:text-zinc-100"
                  }`}
                >
                  Monthly
                </button>
                <button
                  onClick={() => setIsYearly(true)}
                  className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
                    isYearly ? "bg-zinc-100 text-zinc-900" : "text-zinc-400 hover:text-zinc-100"
                  }`}
                >
                  Yearly
                  <span className="ml-1.5 text-xs text-emerald-500">Save 20%</span>
                </button>
              </div>
            </motion.div>

            {/* Pricing Cards */}
            <div className="grid gap-8 md:grid-cols-3">
              {/* Card 1: The Rookie (Free) */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0 }}
                className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-8"
              >
                <div className="mb-6">
                  <h3 className="text-lg font-semibold text-zinc-100">The Rookie</h3>
                  <p className="text-sm text-zinc-500">For those just getting started</p>
                </div>
                <div className="mb-6 flex items-baseline">
                  <span className="text-5xl font-bold">$0</span>
                  <span className="ml-2 text-zinc-500">/forever</span>
                </div>
                <ul className="mb-8 space-y-4">
                  {[
                    "5 practice sessions per day",
                    "50 generic objections library",
                    "Basic AI feedback",
                    "Community access",
                  ].map((feature) => (
                    <li key={feature} className="flex items-start gap-3 text-sm text-zinc-400">
                      <Check className="h-5 w-5 text-zinc-600 shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Button
                  onClick={onGetStarted}
                  variant="outline"
                  className="w-full border-zinc-700 text-zinc-100 hover:bg-zinc-800 bg-transparent"
                >
                  Get Started Free
                </Button>
              </motion.div>

              {/* Card 2: The Closer (Pro) - Highlighted */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.1 }}
                className="relative rounded-2xl border-2 border-blue-500/50 bg-blue-500/5 p-8 shadow-[0_0_60px_rgba(59,130,246,0.15)]"
              >
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-blue-500 px-4 py-1 text-xs font-semibold text-white">
                  Most Popular
                </div>
                <div className="mb-6">
                  <h3 className="text-lg font-semibold text-zinc-100">The Closer</h3>
                  <p className="text-sm text-zinc-500">For serious sales professionals</p>
                </div>
                <div className="mb-6 flex items-baseline">
                  <span className="text-5xl font-bold">${isYearly ? "39" : "49"}</span>
                  <span className="ml-2 text-zinc-500">/month</span>
                </div>
                {isYearly && <p className="mb-4 text-sm text-emerald-400">Billed annually (${39 * 12}/year)</p>}
                <ul className="mb-8 space-y-4">
                  {[
                    "Unlimited practice sessions",
                    "AI-generated custom objections",
                    "Advanced recording analysis",
                    "Tonality & empathy scoring",
                    "Industry benchmarks",
                    "Priority support",
                  ].map((feature) => (
                    <li key={feature} className="flex items-start gap-3 text-sm text-zinc-300">
                      <Check className="h-5 w-5 text-blue-400 shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Button
                  onClick={onGetStarted}
                  className="w-full bg-blue-600 text-white hover:bg-blue-500 shadow-[0_0_20px_rgba(59,130,246,0.4)]"
                >
                  Start 14-Day Free Trial
                </Button>
              </motion.div>

              {/* Card 3: The VP (Team) */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-8"
              >
                <div className="mb-6">
                  <h3 className="text-lg font-semibold text-zinc-100">The VP</h3>
                  <p className="text-sm text-zinc-500">For high-performing teams</p>
                </div>
                <div className="mb-6 flex items-baseline">
                  <span className="text-5xl font-bold">Custom</span>
                </div>
                <p className="mb-4 text-sm text-zinc-500">Contact us for custom pricing</p>
                <ul className="mb-8 space-y-4">
                  {[
                    "Everything in The Closer",
                    "Team analytics dashboard",
                    "Manager leaderboards",
                    "Custom objection libraries",
                    "SSO & admin controls",
                    "Dedicated success manager",
                    "API access",
                  ].map((feature) => (
                    <li key={feature} className="flex items-start gap-3 text-sm text-zinc-400">
                      <Check className="h-5 w-5 text-zinc-600 shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Button
                  variant="outline"
                  className="w-full border-zinc-700 text-zinc-100 hover:bg-zinc-800 bg-transparent"
                >
                  Contact Sales
                </Button>
              </motion.div>
            </div>

            {/* FAQ or Trust section */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
              className="mt-20 text-center"
            >
              <p className="text-zinc-500">
                No credit card required. Cancel anytime.{" "}
                <button onClick={() => handleNavClick("METHODOLOGY")} className="text-blue-400 hover:underline">
                  Learn about our methodology
                </button>
              </p>
            </motion.div>
          </div>
        </section>
      )}

      {/* Footer - Always shown */}
      <footer className="border-t border-zinc-800 py-12">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
            <button onClick={handleLogoClick} className="flex items-center gap-3 cursor-pointer">
              <div className="flex h-12 w-12 items-center justify-center">
                <Image
                  src="/Gemini_Generated_Image_clvb2eclvb2eclvb.png"
                  alt="Salesly logo"
                  width={48}
                  height={48}
                  className="h-12 w-12 mix-blend-multiply dark:mix-blend-screen"
                />
              </div>
              <span className="text-lg font-semibold tracking-tight">Salesly</span>
            </button>
            <div className="flex gap-6 text-sm text-zinc-500">
              <a href="/privacy" className="hover:text-zinc-300 transition-colors">
                Privacy
              </a>
              <a href="/terms" className="hover:text-zinc-300 transition-colors">
                Terms
              </a>
            </div>
            <p className="text-sm text-zinc-600">© 2025 Salesly. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
