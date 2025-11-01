"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { Trophy, Medal, Users, Building2, MapPin, User, ChevronDown, Filter, Linkedin, Mail } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import type { OnboardingData } from "./onboarding-page"

interface LeaderboardPageProps {
  userProfile?: OnboardingData | null
}

interface LeaderboardUser {
  id: string
  rank: number
  full_name: string | null
  profile_picture: string | null
  total_points: number | null
  average_score: number | null
  country: string | null
  industry: string | null
  sale_type: string | null
  linkedin_url?: string | null
  public_email?: string | null
}

export function LeaderboardPage({ userProfile }: LeaderboardPageProps) {
  const [countryFilter, setCountryFilter] = useState<string>("all")
  const [industryFilter, setIndustryFilter] = useState<string>("all")
  const [saleTypeFilter, setSaleTypeFilter] = useState<string>("all")
  const [leaderboardData, setLeaderboardData] = useState<LeaderboardUser[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [userRank, setUserRank] = useState<{ rank: number; total: number } | null>(null)
  const [filterOptions, setFilterOptions] = useState<{
    countries: Array<{ id: string; label: string }>
    industries: Array<{ id: string; label: string }>
    saleTypes: Array<{ id: string; label: string }>
  }>({ countries: [], industries: [], saleTypes: [] })
  
  const profilePicture = userProfile?.profilePicture || null
  const initials = userProfile?.fullName
    ?.split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) || "U"

  // Fetch filter options on mount
  useEffect(() => {
    async function fetchFilterOptions() {
      try {
        const response = await fetch('/api/leaderboard/filters')
        if (response.ok) {
          const data = await response.json()
          setFilterOptions(data)
        }
      } catch (err) {
        console.error('Error fetching filter options:', err)
      }
    }
    fetchFilterOptions()
  }, [])

  // Fetch leaderboard data when filters change
  useEffect(() => {
    async function fetchLeaderboard() {
      setIsLoading(true)
      setError(null)

      try {
        const params = new URLSearchParams()
        
        // Apply filters (only if not "all")
        if (countryFilter !== "all") {
          params.append("country", countryFilter)
        }
        if (industryFilter !== "all") {
          params.append("industry", industryFilter)
        }
        if (saleTypeFilter !== "all") {
          params.append("sale_type", saleTypeFilter)
        }

        const response = await fetch(`/api/leaderboard?${params.toString()}`)
        
        if (!response.ok) {
          throw new Error("Failed to fetch leaderboard")
        }

        const data = await response.json()
        setLeaderboardData(data || [])

        // Find current user's rank
        if (userProfile?.fullName) {
          const userIndex = data.findIndex(
            (user: LeaderboardUser) => user.full_name === userProfile.fullName
          )
          if (userIndex !== -1) {
            setUserRank({ rank: userIndex + 1, total: data.length })
          }
        }
      } catch (err) {
        console.error("Error fetching leaderboard:", err)
        setError(err instanceof Error ? err.message : "Failed to load leaderboard")
      } finally {
        setIsLoading(false)
      }
    }

    fetchLeaderboard()
  }, [countryFilter, industryFilter, saleTypeFilter, userProfile])

  // Extract top 3 users for podium
  const topUsers = leaderboardData.slice(0, 3).map((user, index) => ({
    ...user,
    rank: user.rank,
    name: user.full_name || "Unknown",
    avatar: user.profile_picture || null,
    points: user.total_points || 0,
    averageGrade: user.average_score || 0,
    badge: index === 0 ? "🥇" : index === 1 ? "🥈" : "🥉",
  }))

  // Get user's own data
  const currentUser = leaderboardData.find(
    (user) => user.full_name === userProfile?.fullName
  )

  // Table data (rank 4 onwards)
  const tableData = leaderboardData.slice(3)

  // Helper to get initials from name
  const getInitials = (name: string | null) => {
    if (!name) return "U"
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
  }

  const ContactIcon = ({ user }: { user: LeaderboardUser }) => {
    if (user.linkedin_url) {
      return (
        <a
          href={user.linkedin_url.startsWith("http") ? user.linkedin_url : `https://${user.linkedin_url}`}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 text-zinc-400 hover:text-blue-500 transition-colors"
          aria-label="LinkedIn profile"
        >
          <Linkedin className="h-4 w-4" />
        </a>
      )
    }
    if (user.public_email) {
      return (
        <a
          href={`mailto:${user.public_email}`}
          className="shrink-0 text-zinc-400 hover:text-blue-500 transition-colors"
          aria-label="Email"
        >
          <Mail className="h-4 w-4" />
        </a>
      )
    }
    return null
  }

  if (error) {
    return (
      <div className="flex h-full items-center justify-center bg-background">
        <div className="text-center">
          <p className="text-red-400">Error: {error}</p>
          <p className="mt-2 text-sm text-zinc-500">Please try again later</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col bg-background">
      {/* Header */}
      <div className="border-b border-zinc-800 px-8 py-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/20">
            <Trophy className="h-5 w-5 text-amber-400" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-zinc-100">Leaderboard</h1>
            <p className="text-sm text-zinc-500">See how you rank against other sales professionals</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="border-b border-zinc-800 px-8 py-4">
        <div className="flex items-center gap-4">
          <Filter className="h-4 w-4 text-zinc-500" />
          <span className="text-sm font-medium text-zinc-400">Filter by:</span>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="h-9 border-zinc-800 bg-card text-zinc-300 hover:bg-zinc-800">
                <MapPin className="mr-2 h-4 w-4" />
                {countryFilter === "all" 
                  ? "All Countries" 
                  : filterOptions.countries.find(c => c.id === countryFilter)?.label || countryFilter}
                <ChevronDown className="ml-2 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="border-zinc-800 bg-card">
              <DropdownMenuItem
                onClick={() => setCountryFilter("all")}
                className="text-zinc-300 focus:bg-zinc-800"
              >
                All Countries
              </DropdownMenuItem>
              {filterOptions.countries.map((country) => (
                <DropdownMenuItem
                  key={country.id}
                  onClick={() => setCountryFilter(country.id)}
                  className="text-zinc-300 focus:bg-zinc-800"
                >
                  {country.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="h-9 border-zinc-800 bg-card text-zinc-300 hover:bg-zinc-800">
                <Building2 className="mr-2 h-4 w-4" />
                {industryFilter === "all" 
                  ? "All Industries" 
                  : filterOptions.industries.find(i => i.id === industryFilter)?.label || industryFilter}
                <ChevronDown className="ml-2 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="border-zinc-800 bg-card">
              <DropdownMenuItem
                onClick={() => setIndustryFilter("all")}
                className="text-zinc-300 focus:bg-zinc-800"
              >
                All Industries
              </DropdownMenuItem>
              {filterOptions.industries.map((industry) => (
                <DropdownMenuItem
                  key={industry.id}
                  onClick={() => setIndustryFilter(industry.id)}
                  className="text-zinc-300 focus:bg-zinc-800"
                >
                  {industry.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="h-9 border-zinc-800 bg-card text-zinc-300 hover:bg-zinc-800">
                <Users className="mr-2 h-4 w-4" />
                {saleTypeFilter === "all" 
                  ? "All Sale Types" 
                  : filterOptions.saleTypes.find(s => s.id === saleTypeFilter)?.label || saleTypeFilter}
                <ChevronDown className="ml-2 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="border-zinc-800 bg-card">
              <DropdownMenuItem
                onClick={() => setSaleTypeFilter("all")}
                className="text-zinc-300 focus:bg-zinc-800"
              >
                All Sale Types
              </DropdownMenuItem>
              {filterOptions.saleTypes.map((saleType) => (
                <DropdownMenuItem
                  key={saleType.id}
                  onClick={() => setSaleTypeFilter(saleType.id)}
                  className="text-zinc-300 focus:bg-zinc-800"
                >
                  {saleType.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-8">
        {/* Podium */}
        {topUsers.length >= 3 && (
          <div className="mb-10 flex items-end justify-center gap-4">
            {/* 2nd Place */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="flex flex-col items-center"
            >
              <Avatar className="mb-3 h-16 w-16 border-4 border-zinc-500">
                {topUsers[1].avatar ? <AvatarImage src={topUsers[1].avatar} /> : null}
                <AvatarFallback className="bg-zinc-800 text-lg">{getInitials(topUsers[1].name)}</AvatarFallback>
              </Avatar>
              <span className="text-3xl">{topUsers[1].badge}</span>
              <div className="mt-3 w-32 rounded-t-xl bg-gradient-to-b from-zinc-700 to-zinc-800 px-4 pb-4 pt-6 text-center">
                <p className="font-semibold text-zinc-100">{topUsers[1].name}</p>
                <p className="mt-2 text-sm font-bold text-emerald-400">{(topUsers[1].averageGrade * 100).toFixed(0)}%</p>
                <div className="mt-2"><ContactIcon user={topUsers[1]} /></div>
              </div>
            </motion.div>

            {/* 1st Place */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center"
            >
              <div className="relative">
                <Avatar className="mb-3 h-20 w-20 border-4 border-amber-500">
                  {topUsers[0].avatar ? <AvatarImage src={topUsers[0].avatar} /> : null}
                  <AvatarFallback className="bg-zinc-800 text-xl">{getInitials(topUsers[0].name)}</AvatarFallback>
                </Avatar>
                <div className="absolute -top-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full bg-amber-500">
                  <Medal className="h-4 w-4 text-white" />
                </div>
              </div>
              <span className="text-4xl">{topUsers[0].badge}</span>
              <div className="mt-3 w-36 rounded-t-xl bg-gradient-to-b from-amber-500/30 to-amber-500/10 px-4 pb-4 pt-8 text-center border-t-2 border-amber-500">
                <p className="font-semibold text-zinc-100">{topUsers[0].name}</p>
                <p className="mt-2 text-lg font-bold text-emerald-400">{(topUsers[0].averageGrade * 100).toFixed(0)}%</p>
                <div className="mt-2"><ContactIcon user={topUsers[0]} /></div>
              </div>
            </motion.div>

            {/* 3rd Place */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="flex flex-col items-center"
            >
              <Avatar className="mb-3 h-14 w-14 border-4 border-amber-700">
                {topUsers[2].avatar ? <AvatarImage src={topUsers[2].avatar} /> : null}
                <AvatarFallback className="bg-zinc-800">{getInitials(topUsers[2].name)}</AvatarFallback>
              </Avatar>
              <span className="text-2xl">{topUsers[2].badge}</span>
              <div className="mt-3 w-28 rounded-t-xl bg-gradient-to-b from-amber-900/50 to-amber-900/20 px-4 pb-4 pt-4 text-center">
                <p className="text-sm font-semibold text-zinc-100">{topUsers[2].name}</p>
                <p className="mt-2 text-sm font-bold text-emerald-400">{(topUsers[2].averageGrade * 100).toFixed(0)}%</p>
                <div className="mt-2"><ContactIcon user={topUsers[2]} /></div>
              </div>
            </motion.div>
          </div>
        )}

        {/* Leaderboard Table */}
        <div className="rounded-xl border border-zinc-800 bg-card overflow-hidden">
          <div className="grid grid-cols-12 gap-4 border-b border-zinc-800 bg-surface px-6 py-3 text-xs font-medium uppercase tracking-wider text-zinc-500">
            <div className="col-span-1">Rank</div>
            <div className="col-span-4">User</div>
            <div className="col-span-2">Avg Grade</div>
            <div className="col-span-3">Points</div>
            <div className="col-span-2 text-right">Contact</div>
          </div>

          <div className="divide-y divide-zinc-800">
            {isLoading ? (
              <div className="px-6 py-12 text-center">
                <div className="mx-auto mb-3 h-6 w-6 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
                <p className="text-sm text-zinc-500">Loading leaderboard...</p>
              </div>
            ) : tableData.length === 0 ? (
              <div className="px-6 py-8 text-center text-zinc-400">
                No users found in this leaderboard
              </div>
            ) : (
              tableData.map((user, index) => (
                <motion.div
                  key={user.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="grid grid-cols-12 gap-4 px-6 py-4 items-center hover:bg-zinc-800/50 transition-colors"
                >
                  <div className="col-span-1">
                    <span className="font-mono text-lg font-semibold text-zinc-400">{user.rank}</span>
                  </div>
                  <div className="col-span-4 flex items-center gap-3">
                    <Avatar className="h-10 w-10 border border-zinc-700 shrink-0">
                      {user.profile_picture ? <AvatarImage src={user.profile_picture} /> : null}
                      <AvatarFallback className="bg-zinc-800 text-xs">
                        {getInitials(user.full_name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="font-medium text-zinc-100 truncate">{user.full_name || "Unknown"}</p>
                      {user.industry && (
                        <p className="text-xs text-zinc-500 truncate">{user.industry}</p>
                      )}
                    </div>
                  </div>
                  <div className="col-span-2">
                    <span className="text-lg font-semibold text-emerald-400">
                      {((user.average_score || 0) * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className="col-span-3">
                    <span className="text-sm text-zinc-400">
                      {user.total_points?.toLocaleString() || 0} pts
                    </span>
                  </div>
                  <div className="col-span-2 flex justify-end">
                    <ContactIcon user={user} />
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </div>

        {/* Your Position */}
        {currentUser && (
          <div className="mt-6 rounded-xl border border-blue-500/30 bg-blue-500/10 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <Avatar className="h-10 w-10 border-2 border-blue-500/30">
                  {profilePicture ? (
                    <AvatarImage src={profilePicture} />
                  ) : null}
                  <AvatarFallback className="bg-blue-500/20 text-blue-400">
                    {profilePicture ? initials : <User className="h-5 w-5" />}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="text-sm text-zinc-400">Your Position</p>
                  <p className="text-xl font-bold text-zinc-100">
                    #{currentUser.rank} of {leaderboardData.length}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm text-zinc-400">Average Grade</p>
                <p className="text-xl font-bold text-emerald-400">
                  {((currentUser.average_score || 0) * 100).toFixed(0)}%
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
