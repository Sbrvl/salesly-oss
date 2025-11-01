"use client"

import { useState, useRef, useEffect } from "react"
import { motion } from "framer-motion"
import { Mail, Briefcase, Building2, TrendingUp, Award, Target, Calendar, Package, User, Edit, Save, X, Camera, Check } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useUser } from "@auth0/nextjs-auth0/client"
import { cn } from "@/lib/utils"
import type { OnboardingData } from "./onboarding-page"
import { countries, industries, saleTypes, dealSizes } from "@/lib/onboarding-constants"

interface ProfilePageProps {
  userProfile: OnboardingData | null
  onProfileUpdate?: (data: Partial<OnboardingData>) => void
}

const industryLabels: Record<string, string> = {
  saas: "SaaS",
  "real-estate": "Real Estate",
  fintech: "FinTech / Wealth Management",
  cybersecurity: "Cybersecurity",
  "medical-devices": "Medical Devices",
  logistics: "Logistics",
  "marketing-agency": "Marketing Agency",
  solar: "Solar / Renewables",
  consulting: "Consulting",
  "car-selling-rental": "Car Selling and Rental",
  edtech: "EdTech",
  insurance: "Insurance",
  manufacturing: "Manufacturing",
}

const dealSizeLabels: Record<string, string> = {
  high: "High Ticket ($10k+)",
  mid: "Mid Market",
  low: "Low Ticket / Transactional",
}

interface ProfileData {
  profile: {
    full_name: string | null
    email: string | null
    profile_picture: string | null
    industry: string | null
    product_description: string | null
    created_at: string | null
    member_since: string
    job_title: string | null
    deal_size: string | null
    country: string | null
    sale_type: string | null
  }
  stats: {
    total_points: number
    average_score: number
  }
  achievements: Array<{
    icon: string
    label: string
    description: string
    unlocked: boolean
  }>
}

interface DashboardData {
  profile: {
    full_name: string | null
    job_title: string | null
    industry: string | null
    deal_size: string | null
    profile_picture: string | null
  }
  stats: {
    average_score: number
    problems_solved: number
    total_points: number
  }
  recentActivity: Array<{
    id: string
    problem_id: string
    score: number
    created_at: string
    date: string
    problem: {
      title: string
      difficulty: string
    }
  }>
}

export function ProfilePage({ userProfile, onProfileUpdate }: ProfilePageProps) {
  const { user: auth0User } = useUser()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [profileImage, setProfileImage] = useState<string | null>(null)
  const [profileData, setProfileData] = useState<ProfileData | null>(null)
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null)
  const [isLoadingProfile, setIsLoadingProfile] = useState(true)
  const [isLoadingStats, setIsLoadingStats] = useState(true)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [statsError, setStatsError] = useState<string | null>(null)
  
  // Edit mode state
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [editFormData, setEditFormData] = useState({
    profilePicture: "",
    fullName: "",
    jobTitle: "",
    country: "",
    industry: "",
    saleType: "",
    dealSize: "",
    productDescription: "",
  })

  // Fetch profile data
  useEffect(() => {
    async function fetchProfileData() {
      try {
        setIsLoadingProfile(true)
        setProfileError(null)
        const response = await fetch('/api/user/profile')
        
        if (!response.ok) {
          throw new Error('Failed to fetch profile data')
        }

        const data = await response.json()
        setProfileData(data)
        // Set profile image from API data
        setProfileImage(data.profile.profile_picture || null)
      } catch (err) {
        console.error('Error fetching profile data:', err)
        setProfileError(err instanceof Error ? err.message : 'Failed to load profile')
      } finally {
        setIsLoadingProfile(false)
      }
    }

    fetchProfileData()
  }, [])

  // Get display values from profile data or fallbacks
  const name = profileData?.profile.full_name || "N/A"
  const jobTitle = profileData?.profile.job_title || "N/A"
  const email = profileData?.profile.email || "N/A"
  const industry = profileData?.profile.industry
    ? industryLabels[profileData.profile.industry] || profileData.profile.industry
    : "N/A"
  const dealSize = profileData?.profile.deal_size
    ? dealSizeLabels[profileData.profile.deal_size] || profileData.profile.deal_size
    : "N/A"
  const profilePicture = profileImage || profileData?.profile.profile_picture || auth0User?.picture || null
  const productDescription = profileData?.profile.product_description || null
  const memberSince = profileData?.profile.member_since || "N/A"
  
  const initials = name !== "N/A"
    ? name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : ""


  // Fetch dashboard data (stats and recent activity)
  useEffect(() => {
    async function fetchDashboardData() {
      try {
        setIsLoadingStats(true)
        setStatsError(null)
        const response = await fetch('/api/user/dashboard-data')
        
        if (!response.ok) {
          throw new Error('Failed to fetch dashboard data')
        }

        const data = await response.json()
        setDashboardData(data)
      } catch (err) {
        console.error('Error fetching dashboard data:', err)
        setStatsError(err instanceof Error ? err.message : 'Failed to load stats')
      } finally {
        setIsLoadingStats(false)
      }
    }

    fetchDashboardData()
  }, [])

  const handlePhotoClick = () => {
    fileInputRef.current?.click()
  }

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      // Revoke old URL if exists
      if (profileImage && profileImage.startsWith("blob:")) {
        URL.revokeObjectURL(profileImage)
      }
      const objectUrl = URL.createObjectURL(file)
      setProfileImage(objectUrl)
      // Notify parent of the update
      if (onProfileUpdate) {
        onProfileUpdate({ profilePicture: objectUrl })
      }
    }
  }

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      if (profileImage && profileImage.startsWith("blob:")) {
        URL.revokeObjectURL(profileImage)
      }
    }
  }, [profileImage])

  // Initialize edit form data when profile data is loaded
  useEffect(() => {
    if (profileData && !isEditing) {
      setEditFormData({
        profilePicture: profileData.profile.profile_picture || "",
        fullName: profileData.profile.full_name || "",
        jobTitle: profileData.profile.job_title || "",
        country: profileData.profile.country || "",
        industry: profileData.profile.industry || "",
        saleType: profileData.profile.sale_type || "",
        dealSize: profileData.profile.deal_size || "",
        productDescription: profileData.profile.product_description || "",
      })
    }
  }, [profileData, isEditing])

  const handleEditClick = () => {
    setIsEditing(true)
    // Load current profile data into edit form
    if (profileData) {
      setEditFormData({
        profilePicture: profileData.profile.profile_picture || "",
        fullName: profileData.profile.full_name || "",
        jobTitle: profileData.profile.job_title || "",
        country: profileData.profile.country || "",
        industry: profileData.profile.industry || "",
        saleType: profileData.profile.sale_type || "",
        dealSize: profileData.profile.deal_size || "",
        productDescription: profileData.profile.product_description || "",
      })
      setProfileImage(profileData.profile.profile_picture || null)
    }
  }

  const handleCancelEdit = () => {
    setIsEditing(false)
    // Reset form data to current profile data
    if (profileData) {
      setEditFormData({
        profilePicture: profileData.profile.profile_picture || "",
        fullName: profileData.profile.full_name || "",
        jobTitle: profileData.profile.job_title || "",
        country: profileData.profile.country || "",
        industry: profileData.profile.industry || "",
        saleType: profileData.profile.sale_type || "",
        dealSize: profileData.profile.deal_size || "",
        productDescription: profileData.profile.product_description || "",
      })
      setProfileImage(profileData.profile.profile_picture || null)
    }
  }

  const handleSaveProfile = async () => {
    // Validate form
    if (!editFormData.fullName.trim() || !editFormData.jobTitle.trim() || !editFormData.country || !editFormData.industry) {
      setProfileError("Please fill in all required fields")
      return
    }

    if (!editFormData.saleType || !editFormData.dealSize || editFormData.productDescription.trim().length < 10) {
      setProfileError("Please complete all fields including product description (minimum 10 characters)")
      return
    }

    setIsSaving(true)
    setProfileError(null)

    try {
      const response = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          profileData: {
            profilePicture: editFormData.profilePicture,
            fullName: editFormData.fullName.trim(),
            jobTitle: editFormData.jobTitle.trim(),
            country: editFormData.country,
            industry: editFormData.industry,
            saleType: editFormData.saleType,
            dealSize: editFormData.dealSize,
            productDescription: editFormData.productDescription.trim(),
          },
        }),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.error || 'Failed to update profile')
      }

      // Refresh profile data
      const profileResponse = await fetch('/api/user/profile')
      if (profileResponse.ok) {
        const updatedData = await profileResponse.json()
        setProfileData(updatedData)
        setProfileImage(updatedData.profile.profile_picture || null)
      }

      setIsEditing(false)
      
      // Notify parent component if callback exists
      if (onProfileUpdate) {
        onProfileUpdate({
          profilePicture: editFormData.profilePicture,
          fullName: editFormData.fullName.trim(),
          jobTitle: editFormData.jobTitle.trim(),
          country: editFormData.country,
          industry: editFormData.industry,
          saleType: editFormData.saleType as "product" | "service",
          dealSize: editFormData.dealSize as "high" | "mid" | "low",
          productDescription: editFormData.productDescription.trim(),
        })
      }
    } catch (err) {
      console.error('Error saving profile:', err)
      setProfileError(err instanceof Error ? err.message : 'Failed to save profile')
    } finally {
      setIsSaving(false)
    }
  }

  const handleEditImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      // Revoke old URL if exists
      if (profileImage && profileImage.startsWith("blob:")) {
        URL.revokeObjectURL(profileImage)
      }
      const objectUrl = URL.createObjectURL(file)
      setProfileImage(objectUrl)
      setEditFormData(prev => ({ ...prev, profilePicture: objectUrl }))
    }
  }

  return (
    <div className="flex h-full flex-col bg-background">
      {/* Header */}
      <div className="border-b border-zinc-800 px-8 py-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-zinc-100">Profile</h1>
            <p className="mt-1 text-sm text-zinc-500">Manage your account and track your progress</p>
          </div>
          {!isEditing && (
            <Button
              onClick={handleEditClick}
              variant="outline"
              className="border-zinc-800 bg-card text-zinc-300 hover:bg-zinc-800"
            >
              <Edit className="mr-2 h-4 w-4" />
              Edit Profile
            </Button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-8">
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Profile Card - View or Edit Mode */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-xl border border-zinc-800 bg-card p-6"
          >
            {!isEditing ? (
              <>
                <div className="mb-6 flex items-center gap-4">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                  <button onClick={handlePhotoClick} className="cursor-pointer">
                    <Avatar className="h-20 w-20 border-4 border-emerald-500/30">
                      {profilePicture ? (
                        <AvatarImage src={profilePicture} />
                      ) : null}
                      <AvatarFallback className="bg-zinc-800 text-2xl">
                        {profilePicture ? initials : <User className="h-10 w-10 text-zinc-400" />}
                      </AvatarFallback>
                    </Avatar>
                  </button>
                  <div>
                    <h2 className="text-xl font-semibold text-zinc-100">{name}</h2>
                    <p className="text-sm text-zinc-500">{jobTitle}</p>
                    <Badge className="mt-2 bg-emerald-500/20 text-emerald-400 border-0">Pro Member</Badge>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center gap-3 text-sm">
                    <Mail className="h-4 w-4 text-zinc-500" />
                    <span className="text-zinc-300">{email}</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <Building2 className="h-4 w-4 text-zinc-500" />
                    <span className="text-zinc-300">{industry}</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <Briefcase className="h-4 w-4 text-zinc-500" />
                    <span className="text-zinc-300">{dealSize}</span>
                  </div>
                  {productDescription && (
                    <div className="flex items-start gap-3 text-sm">
                      <Package className="h-4 w-4 text-zinc-500 mt-0.5" />
                      <span className="text-zinc-300 line-clamp-2">{productDescription}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-3 text-sm">
                    <Calendar className="h-4 w-4 text-zinc-500" />
                    <span className="text-zinc-300">{memberSince}</span>
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-6">
                {/* Profile Picture Upload */}
                <div className="flex justify-center">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleEditImageUpload}
                    className="hidden"
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="group relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-zinc-700 bg-card transition-all hover:border-blue-500"
                  >
                    {profileImage ? (
                      <img
                        src={profileImage}
                        alt="Profile"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-zinc-500 group-hover:text-blue-400">
                        <Camera className="h-6 w-6 mb-1" />
                        <span className="text-xs">Upload</span>
                      </div>
                    )}
                    {profileImage && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                        <Camera className="h-6 w-6 text-white" />
                      </div>
                    )}
                  </button>
                </div>

                {/* Form Fields */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-fullName" className="text-zinc-400">
                      Full Name
                    </Label>
                    <Input
                      id="edit-fullName"
                      value={editFormData.fullName}
                      onChange={(e) => setEditFormData(prev => ({ ...prev, fullName: e.target.value }))}
                      placeholder="John Doe"
                      className="h-12 border-zinc-800 bg-surface text-zinc-100 placeholder:text-zinc-600 focus:border-blue-500 focus:ring-blue-500/20"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-jobTitle" className="text-zinc-400">
                      Job Title
                    </Label>
                    <Input
                      id="edit-jobTitle"
                      value={editFormData.jobTitle}
                      onChange={(e) => setEditFormData(prev => ({ ...prev, jobTitle: e.target.value }))}
                      placeholder="Account Executive"
                      className="h-12 border-zinc-800 bg-surface text-zinc-100 placeholder:text-zinc-600 focus:border-blue-500 focus:ring-blue-500/20"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-zinc-400">Country</Label>
                  <Select value={editFormData.country} onValueChange={(value) => setEditFormData(prev => ({ ...prev, country: value }))}>
                    <SelectTrigger className="h-12 border-zinc-800 bg-surface text-zinc-100 focus:border-blue-500 focus:ring-blue-500/20">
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
                        type="button"
                        onClick={() => setEditFormData(prev => ({ ...prev, industry: ind.id }))}
                        className={cn(
                          "relative flex items-center justify-center rounded-lg border-2 px-3 py-3 text-sm font-medium transition-all duration-200",
                          editFormData.industry === ind.id
                            ? "border-emerald-500 bg-emerald-500/15 text-emerald-400"
                            : "border-zinc-800 bg-surface text-zinc-400 hover:border-zinc-700 hover:text-zinc-300",
                        )}
                      >
                        {ind.label}
                        {editFormData.industry === ind.id && (
                          <div className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500">
                            <Check className="h-3 w-3 text-white" />
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <Label className="text-zinc-400">Type of Sale</Label>
                  <div className="grid grid-cols-2 gap-3">
                    {saleTypes.map((type) => (
                      <button
                        key={type.id}
                        type="button"
                        onClick={() => setEditFormData(prev => ({ ...prev, saleType: type.id as "product" | "service" }))}
                        className={cn(
                          "flex items-center justify-center gap-2 rounded-lg border-2 p-4 transition-all duration-200",
                          editFormData.saleType === type.id
                            ? "border-blue-500 bg-blue-500/10"
                            : "border-zinc-800 bg-surface hover:border-zinc-700",
                        )}
                      >
                        <div
                          className={cn(
                            "flex h-5 w-5 items-center justify-center rounded-full border-2",
                            editFormData.saleType === type.id ? "border-blue-500 bg-blue-500" : "border-zinc-600",
                          )}
                        >
                          {editFormData.saleType === type.id && <div className="h-2 w-2 rounded-full bg-white" />}
                        </div>
                        <span className={cn("font-medium", editFormData.saleType === type.id ? "text-blue-400" : "text-zinc-300")}>
                          {type.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <Label className="text-zinc-400">Deal Size</Label>
                  <div className="grid grid-cols-3 gap-3">
                    {dealSizes.map((size) => (
                      <button
                        key={size.id}
                        type="button"
                        onClick={() => setEditFormData(prev => ({ ...prev, dealSize: size.id as "high" | "mid" | "low" }))}
                        className={cn(
                          "flex items-center justify-center gap-2 rounded-lg border-2 p-4 transition-all duration-200",
                          editFormData.dealSize === size.id
                            ? "border-emerald-500 bg-emerald-500/10"
                            : "border-zinc-800 bg-surface hover:border-zinc-700",
                        )}
                      >
                        <div
                          className={cn(
                            "flex h-5 w-5 items-center justify-center rounded-full border-2",
                            editFormData.dealSize === size.id ? "border-emerald-500 bg-emerald-500" : "border-zinc-600",
                          )}
                        >
                          {editFormData.dealSize === size.id && <div className="h-2 w-2 rounded-full bg-white" />}
                        </div>
                        <div className="text-left">
                          <span className={cn("block font-medium", editFormData.dealSize === size.id ? "text-emerald-400" : "text-zinc-300")}>
                            {size.label}
                          </span>
                          <span className="text-xs text-zinc-500">{size.description}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit-productDescription" className="text-zinc-400">
                    Product Description
                  </Label>
                  <Textarea
                    id="edit-productDescription"
                    value={editFormData.productDescription}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, productDescription: e.target.value }))}
                    placeholder="E.g., 'I sell a $50k AI marketing tool to CMOs that replaces agencies...'"
                    className="min-h-[140px] resize-none border-zinc-800 bg-surface text-zinc-100 placeholder:text-zinc-500 focus:border-blue-500 focus:ring-blue-500/20"
                  />
                </div>

                {profileError && (
                  <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
                    {profileError}
                  </div>
                )}

                <div className="flex gap-3">
                  <Button
                    onClick={handleCancelEdit}
                    variant="outline"
                    className="flex-1 border-zinc-800 bg-surface text-zinc-300 hover:bg-zinc-800"
                    disabled={isSaving}
                  >
                    <X className="mr-2 h-4 w-4" />
                    Cancel
                  </Button>
                  <Button
                    onClick={handleSaveProfile}
                    className="flex-1 bg-blue-500 text-white hover:bg-blue-600"
                    disabled={isSaving}
                  >
                    {isSaving ? (
                      <>
                        <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="mr-2 h-4 w-4" />
                        Save Changes
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}
          </motion.div>

          {/* Stats Cards */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="space-y-4"
          >
            <div className="rounded-xl border border-zinc-800 bg-card p-5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm text-zinc-500">Problems Solved</span>
                <Target className="h-4 w-4 text-blue-400" />
              </div>
              {isLoadingStats ? (
                <p className="text-3xl font-bold text-zinc-100">...</p>
              ) : statsError ? (
                <p className="text-sm text-red-400">Error</p>
              ) : (
                <>
                  <p className="text-3xl font-bold text-zinc-100">{dashboardData?.stats.problems_solved || 0}</p>
                  <p className="text-xs text-emerald-400">Keep practicing!</p>
                </>
              )}
            </div>

            <div className="rounded-xl border border-zinc-800 bg-card p-5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm text-zinc-500">Average Score</span>
                <TrendingUp className="h-4 w-4 text-emerald-400" />
              </div>
              {isLoadingStats ? (
                <p className="text-3xl font-bold text-emerald-400">...</p>
              ) : statsError ? (
                <p className="text-sm text-red-400">Error</p>
              ) : (
                <>
                  <p className="text-3xl font-bold text-emerald-400">
                    {((dashboardData?.stats.average_score || 0) * 100).toFixed(0)}%
                  </p>
                  <p className="text-xs text-zinc-500">Your average grade</p>
                </>
              )}
            </div>

            <div className="rounded-xl border border-zinc-800 bg-card p-5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm text-zinc-500">Total Points</span>
                <Award className="h-4 w-4 text-amber-400" />
              </div>
              {isLoadingStats ? (
                <p className="text-3xl font-bold text-emerald-400">...</p>
              ) : statsError ? (
                <p className="text-sm text-red-400">Error</p>
              ) : (
                <>
                  <p className="text-3xl font-bold text-emerald-400">
                    {(dashboardData?.stats.total_points || 0).toLocaleString()}
                  </p>
                  <p className="text-xs text-zinc-500">Total points earned</p>
                </>
              )}
            </div>
          </motion.div>

          {/* Achievements */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="rounded-xl border border-zinc-800 bg-card p-6"
          >
            <h3 className="mb-4 font-semibold text-zinc-100">Achievements</h3>
            {isLoadingProfile ? (
              <div className="text-center text-zinc-400 py-4">Loading achievements...</div>
            ) : profileError ? (
              <div className="text-center text-red-400 py-4">Error loading achievements</div>
            ) : profileData?.achievements && profileData.achievements.filter(a => a.unlocked).length > 0 ? (
              <div className="space-y-4">
                {profileData.achievements
                  .filter((achievement) => achievement.unlocked)
                  .map((achievement, index) => (
                    <div
                      key={index}
                      className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{achievement.icon}</span>
                        <div className="flex-1">
                          <p className="text-sm font-medium text-zinc-100">
                            {achievement.label}
                          </p>
                          <p className="text-xs text-zinc-500">{achievement.description}</p>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            ) : (
              <div className="text-center text-zinc-400 py-4">No achievements unlocked yet</div>
            )}
          </motion.div>
        </div>

        {/* Recent Activity */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="mt-6 rounded-xl border border-zinc-800 bg-card overflow-hidden"
        >
          <div className="border-b border-zinc-800 px-6 py-4">
            <h3 className="font-semibold text-zinc-100">Recent Activity</h3>
            <p className="mt-1 text-xs text-zinc-500">Problems you ran in the last 24 hours</p>
          </div>
          <div className="divide-y divide-zinc-800">
            {isLoadingStats ? (
              <div className="px-6 py-8 text-center text-zinc-400">Loading recent activity...</div>
            ) : statsError ? (
              <div className="px-6 py-8 text-center text-red-400">Error loading activity</div>
            ) : dashboardData?.recentActivity && dashboardData.recentActivity.length > 0 ? (
              dashboardData.recentActivity.map((activity) => (
                <div key={activity.id} className="flex items-center justify-between px-6 py-4">
                  <div className="flex items-center gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-800">
                      <Target className="h-5 w-5 text-blue-400" />
                    </div>
                    <div>
                      <p className="font-medium text-zinc-100">{activity.problem.title}</p>
                      <div className="flex items-center gap-2">
                        <Badge
                          className={`border-0 text-xs ${
                            activity.problem.difficulty === "Easy"
                              ? "bg-emerald-500/20 text-emerald-400"
                              : activity.problem.difficulty === "Medium"
                                ? "bg-amber-500/20 text-amber-400"
                                : "bg-red-500/20 text-red-400"
                          }`}
                        >
                          {activity.problem.difficulty}
                        </Badge>
                        <span className="text-xs text-zinc-500">{activity.date}</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <p
                      className={`text-lg font-semibold ${activity.score >= 85 ? "text-emerald-400" : "text-amber-400"}`}
                    >
                      {activity.score}%
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <div className="px-6 py-8 text-center text-zinc-400">No recent activity</div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  )
}
