"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { Trophy, Medal, Building2, MapPin, Users, ChevronDown, Filter, Linkedin, Mail } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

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

interface LandingLeaderboardSectionProps {
  compact?: boolean
}

export function LandingLeaderboardSection({ compact = false }: LandingLeaderboardSectionProps) {
  const [countryFilter, setCountryFilter] = useState<string>("all")
  const [industryFilter, setIndustryFilter] = useState<string>("all")
  const [saleTypeFilter, setSaleTypeFilter] = useState<string>("all")
  const [leaderboardData, setLeaderboardData] = useState<LeaderboardUser[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filterOptions, setFilterOptions] = useState<{
    countries: Array<{ id: string; label: string }>
    industries: Array<{ id: string; label: string }>
    saleTypes: Array<{ id: string; label: string }>
  }>({ countries: [], industries: [], saleTypes: [] })

  useEffect(() => {
    async function fetchFilterOptions() {
      try {
        const response = await fetch("/api/leaderboard/filters")
        if (response.ok) {
          const data = await response.json()
          setFilterOptions(data)
        }
      } catch (err) {
        console.error("Error fetching filter options:", err)
      }
    }
    fetchFilterOptions()
  }, [])

  useEffect(() => {
    async function fetchLeaderboard() {
      setIsLoading(true)
      setError(null)

      try {
        const params = new URLSearchParams()
        if (countryFilter !== "all") params.append("country", countryFilter)
        if (industryFilter !== "all") params.append("industry", industryFilter)
        if (saleTypeFilter !== "all") params.append("sale_type", saleTypeFilter)

        const response = await fetch(`/api/leaderboard?${params.toString()}`)
        if (!response.ok) throw new Error("Failed to fetch leaderboard")

        const data = await response.json()
        setLeaderboardData(data || [])
      } catch (err) {
        console.error("Error fetching leaderboard:", err)
        setError(err instanceof Error ? err.message : "Failed to load leaderboard")
      } finally {
        setIsLoading(false)
      }
    }
    fetchLeaderboard()
  }, [countryFilter, industryFilter, saleTypeFilter])

  const topUsers = leaderboardData.slice(0, 3).map((user, index) => ({
    ...user,
    badge: index === 0 ? "🥇" : index === 1 ? "🥈" : "🥉",
  }))

  const tableData = compact ? leaderboardData.slice(3, 10) : leaderboardData.slice(3)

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
          className="text-zinc-400 hover:text-blue-500 transition-colors"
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
          className="text-zinc-400 hover:text-blue-500 transition-colors"
          aria-label="Email"
        >
          <Mail className="h-4 w-4" />
        </a>
      )
    }
    return null
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="text-center">
          <div className="mb-4 flex justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-amber-500 border-t-transparent" />
          </div>
          <p className="text-zinc-400">Loading leaderboard...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="text-center">
          <p className="text-red-400">Error: {error}</p>
          <p className="mt-2 text-sm text-zinc-500">Please try again later</p>
        </div>
      </div>
    )
  }

  return (
    <div className={compact ? "space-y-6" : "space-y-10"}>
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-4">
        <Filter className="h-4 w-4 text-zinc-500 shrink-0" />
        <span className="text-sm font-medium text-zinc-400 shrink-0">Filter by:</span>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              className="h-9 border-zinc-800 bg-zinc-900/50 text-zinc-300 hover:bg-zinc-800"
            >
              <MapPin className="mr-2 h-4 w-4" />
              {countryFilter === "all"
                ? "All Countries"
                : filterOptions.countries.find((c) => c.id === countryFilter)?.label || countryFilter}
              <ChevronDown className="ml-2 h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="border-zinc-800 bg-zinc-900">
            <DropdownMenuItem onClick={() => setCountryFilter("all")} className="text-zinc-300 focus:bg-zinc-800">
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
            <Button
              variant="outline"
              className="h-9 border-zinc-800 bg-zinc-900/50 text-zinc-300 hover:bg-zinc-800"
            >
              <Building2 className="mr-2 h-4 w-4" />
              {industryFilter === "all"
                ? "All Industries"
                : filterOptions.industries.find((i) => i.id === industryFilter)?.label || industryFilter}
              <ChevronDown className="ml-2 h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="border-zinc-800 bg-zinc-900">
            <DropdownMenuItem onClick={() => setIndustryFilter("all")} className="text-zinc-300 focus:bg-zinc-800">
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
            <Button
              variant="outline"
              className="h-9 border-zinc-800 bg-zinc-900/50 text-zinc-300 hover:bg-zinc-800"
            >
              <Users className="mr-2 h-4 w-4" />
              {saleTypeFilter === "all"
                ? "All Sale Types"
                : filterOptions.saleTypes.find((s) => s.id === saleTypeFilter)?.label || saleTypeFilter}
              <ChevronDown className="ml-2 h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="border-zinc-800 bg-zinc-900">
            <DropdownMenuItem onClick={() => setSaleTypeFilter("all")} className="text-zinc-300 focus:bg-zinc-800">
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

      {/* Podium */}
      {topUsers.length >= 3 && (
        <div className={`flex items-end justify-center gap-2 ${compact ? "gap-2" : "gap-4"}`}>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="flex flex-col items-center"
          >
            <Avatar className={`mb-2 border-4 border-zinc-500 ${compact ? "h-12 w-12" : "h-16 w-16"}`}>
              {topUsers[1].profile_picture ? <AvatarImage src={topUsers[1].profile_picture} /> : null}
              <AvatarFallback className="bg-zinc-800">{getInitials(topUsers[1].full_name)}</AvatarFallback>
            </Avatar>
            <span className={compact ? "text-2xl" : "text-3xl"}>{topUsers[1].badge}</span>
            <div
              className={`mt-2 rounded-t-xl bg-gradient-to-b from-zinc-700 to-zinc-800 px-3 pb-3 pt-4 text-center ${
                compact ? "w-24" : "w-32"
              }`}
            >
              <p className={`font-semibold text-zinc-100 ${compact ? "text-sm" : ""}`}>
                {topUsers[1].full_name || "Unknown"}
              </p>
              <p className={`mt-1 font-bold text-emerald-400 ${compact ? "text-xs" : "text-sm"}`}>
                {((topUsers[1].average_score || 0) * 100).toFixed(0)}%
              </p>
              <div className="mt-2"><ContactIcon user={topUsers[1]} /></div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center"
          >
            <div className="relative">
              <Avatar className={`mb-2 border-4 border-amber-500 ${compact ? "h-14 w-14" : "h-20 w-20"}`}>
                {topUsers[0].profile_picture ? <AvatarImage src={topUsers[0].profile_picture} /> : null}
                <AvatarFallback className="bg-zinc-800">{getInitials(topUsers[0].full_name)}</AvatarFallback>
              </Avatar>
              <div className="absolute -top-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-amber-500">
                <Medal className="h-3 w-3 text-white" />
              </div>
            </div>
            <span className={compact ? "text-3xl" : "text-4xl"}>{topUsers[0].badge}</span>
            <div
              className={`mt-2 rounded-t-xl border-t-2 border-amber-500 bg-gradient-to-b from-amber-500/30 to-amber-500/10 px-3 pb-3 pt-6 text-center ${
                compact ? "w-28" : "w-36"
              }`}
            >
              <p className={`font-semibold text-zinc-100 ${compact ? "text-sm" : ""}`}>
                {topUsers[0].full_name || "Unknown"}
              </p>
              <p className={`mt-1 font-bold text-emerald-400 ${compact ? "text-sm" : "text-lg"}`}>
                {((topUsers[0].average_score || 0) * 100).toFixed(0)}%
              </p>
              <div className="mt-2"><ContactIcon user={topUsers[0]} /></div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="flex flex-col items-center"
          >
            <Avatar className={`mb-2 border-4 border-amber-700 ${compact ? "h-10 w-10" : "h-14 w-14"}`}>
              {topUsers[2].profile_picture ? <AvatarImage src={topUsers[2].profile_picture} /> : null}
              <AvatarFallback className="bg-zinc-800 text-xs">{getInitials(topUsers[2].full_name)}</AvatarFallback>
            </Avatar>
            <span className={compact ? "text-xl" : "text-2xl"}>{topUsers[2].badge}</span>
            <div
              className={`mt-2 rounded-t-xl bg-gradient-to-b from-amber-900/50 to-amber-900/20 px-3 pb-3 pt-3 text-center ${
                compact ? "w-20" : "w-28"
              }`}
            >
              <p className={`font-semibold text-zinc-100 ${compact ? "text-xs" : "text-sm"}`}>
                {topUsers[2].full_name || "Unknown"}
              </p>
              <p className={`mt-1 font-bold text-emerald-400 ${compact ? "text-xs" : "text-sm"}`}>
                {((topUsers[2].average_score || 0) * 100).toFixed(0)}%
              </p>
              <div className="mt-2"><ContactIcon user={topUsers[2]} /></div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Table */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 overflow-hidden">
        <div className="grid grid-cols-12 gap-4 border-b border-zinc-800 bg-zinc-900/80 px-4 py-2 text-xs font-medium uppercase tracking-wider text-zinc-500">
          <div className="col-span-1">Rank</div>
          <div className="col-span-4">User</div>
          <div className="col-span-2">Avg</div>
          <div className="col-span-3">Points</div>
          <div className="col-span-2 text-right">Contact</div>
        </div>
        <div className="divide-y divide-zinc-800">
          {tableData.length === 0 ? (
            <div className="px-4 py-6 text-center text-zinc-400 text-sm">No users found in this leaderboard</div>
          ) : (
            tableData.map((user, index) => (
              <motion.div
                key={user.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.03 }}
                className="grid grid-cols-12 gap-4 px-4 py-3 items-center hover:bg-zinc-800/50 transition-colors"
              >
                <div className="col-span-1">
                  <span className="font-mono font-semibold text-zinc-400">{user.rank}</span>
                </div>
                  <div className="col-span-4 flex items-center gap-2">
                  <Avatar className={`shrink-0 border border-zinc-700 ${compact ? "h-8 w-8" : "h-10 w-10"}`}>
                    {user.profile_picture ? <AvatarImage src={user.profile_picture} /> : null}
                    <AvatarFallback className="bg-zinc-800 text-xs">{getInitials(user.full_name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className={`truncate font-medium text-zinc-100 ${compact ? "text-sm" : ""}`}>
                      {user.full_name || "Unknown"}
                    </p>
                    {!compact && user.industry && (
                      <p className="text-xs text-zinc-500 truncate">{user.industry}</p>
                    )}
                  </div>
                </div>
                <div className="col-span-2">
                  <span className="font-semibold text-emerald-400">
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
    </div>
  )
}
