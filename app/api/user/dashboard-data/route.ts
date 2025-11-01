import { NextRequest, NextResponse } from 'next/server'
import { auth0 } from '@/lib/auth0'
import { supabaseAdmin } from '@/lib/supabase'

// Helper function to normalize date to date-only (UTC midnight)
function normalizeToDateOnly(dateString: string): string {
  const date = new Date(dateString)
  return date.toISOString().split('T')[0] // Returns YYYY-MM-DD format
}

// Helper function to calculate current streak from activity dates
function calculateCurrentStreak(activityDates: string[]): number {
  if (!activityDates || activityDates.length === 0) {
    return 0
  }

  // Normalize all dates to date-only and get unique dates
  const uniqueDates = new Set(activityDates.map(normalizeToDateOnly))

  // Get today and yesterday in UTC
  const now = new Date()
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const yesterday = new Date(today)
  yesterday.setUTCDate(yesterday.getUTCDate() - 1)

  const todayStr = today.toISOString().split('T')[0]
  const yesterdayStr = yesterday.toISOString().split('T')[0]

  // Check if there's activity today or yesterday
  const hasActivityToday = uniqueDates.has(todayStr)
  const hasActivityYesterday = uniqueDates.has(yesterdayStr)

  // If neither today nor yesterday has activity, streak is 0
  if (!hasActivityToday && !hasActivityYesterday) {
    return 0
  }

  // Start counting from today if it has activity, otherwise from yesterday
  let currentDate = hasActivityToday ? new Date(today) : new Date(yesterday)
  let streak = 0

  // Count consecutive days backwards
  while (true) {
    const dateStr = currentDate.toISOString().split('T')[0]
    
    if (uniqueDates.has(dateStr)) {
      streak++
      // Move to previous day
      currentDate.setUTCDate(currentDate.getUTCDate() - 1)
    } else {
      // Gap found, stop counting
      break
    }

    // Safety check to prevent infinite loop (max 365 days)
    if (streak > 365) {
      break
    }
  }

  return streak
}

// Helper function to format relative time
function formatRelativeTime(dateString: string): string {
  const date = new Date(dateString)
  const now = new Date()
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000)

  if (diffInSeconds < 60) {
    return 'Just now'
  }

  const diffInMinutes = Math.floor(diffInSeconds / 60)
  if (diffInMinutes < 60) {
    return `${diffInMinutes} ${diffInMinutes === 1 ? 'minute' : 'minutes'} ago`
  }

  const diffInHours = Math.floor(diffInMinutes / 60)
  if (diffInHours < 24) {
    return `${diffInHours} ${diffInHours === 1 ? 'hour' : 'hours'} ago`
  }

  const diffInDays = Math.floor(diffInHours / 24)
  if (diffInDays < 7) {
    return `${diffInDays} ${diffInDays === 1 ? 'day' : 'days'} ago`
  }

  const diffInWeeks = Math.floor(diffInDays / 7)
  if (diffInWeeks < 4) {
    return `${diffInWeeks} ${diffInWeeks === 1 ? 'week' : 'weeks'} ago`
  }

  const diffInMonths = Math.floor(diffInDays / 30)
  if (diffInMonths < 12) {
    return `${diffInMonths} ${diffInMonths === 1 ? 'month' : 'months'} ago`
  }

  const diffInYears = Math.floor(diffInDays / 365)
  return `${diffInYears} ${diffInYears === 1 ? 'year' : 'years'} ago`
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth0.getSession(request)

    if (!session || !session.user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const { user } = session

    // Get user from Supabase using auth0_id
    const { data: userData, error: userError } = await supabaseAdmin
      .from('users')
      .select('id, full_name, job_title, industry, deal_size, profile_picture, average_score, total_points')
      .eq('auth0_id', user.sub)
      .maybeSingle()

    if (userError) {
      console.error('Error fetching user data:', userError)
      return NextResponse.json({ error: 'Failed to fetch user data' }, { status: 500 })
    }

    if (!userData) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const userId = userData.id

    // Count problems solved (results count)
    const { count: problemsSolved, error: countError } = await supabaseAdmin
      .from('results')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)

    if (countError) {
      console.error('Error counting results:', countError)
      // Continue with 0 if count fails
    }

    // Fetch recent activity: problems run in the last 24 hours (rolling window)
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    const { data: recentResults, error: resultsError } = await supabaseAdmin
      .from('results')
      .select('id, score, created_at, problem_id')
      .eq('user_id', userId)
      .gte('created_at', twentyFourHoursAgo)
      .order('created_at', { ascending: false })
      .limit(50)

    if (resultsError) {
      console.error('Error fetching recent activity:', resultsError)
    }

    // Fetch problem details separately (avoids FK requirement)
    let problemMap: Record<string, { title: string; difficulty: string }> = {}
    if (recentResults && recentResults.length > 0) {
      const problemIds = [...new Set(recentResults.map((r: any) => r.problem_id).filter(Boolean))]
      if (problemIds.length > 0) {
        const { data: problems } = await supabaseAdmin
          .from('problems')
          .select('id, title, difficulty')
          .in('id', problemIds)
        if (problems) {
          problems.forEach((p: any) => {
            problemMap[p.id] = { title: p.title || 'Unknown', difficulty: p.difficulty || 'Medium' }
          })
        }
      }
    }

    // Fetch all results to calculate streak (get distinct dates)
    const { data: allResults, error: streakError } = await supabaseAdmin
      .from('results')
      .select('created_at')
      .eq('user_id', userId)

    let currentStreak = 0
    if (streakError) {
      console.error('Error fetching results for streak calculation:', streakError)
      // Continue with 0 streak if fetch fails
    } else if (allResults && allResults.length > 0) {
      // Extract all created_at dates and calculate streak
      const activityDates = allResults.map((r: any) => r.created_at).filter(Boolean)
      currentStreak = calculateCurrentStreak(activityDates)
    }

    // Build activity-by-date map for current month (for heat map)
    const now = new Date()
    const year = now.getUTCFullYear()
    const month = now.getUTCMonth()
    const firstDay = new Date(Date.UTC(year, month, 1))
    const lastDay = new Date(Date.UTC(year, month + 1, 0))
    const activityByDate: Record<string, number> = {}
    for (let d = new Date(firstDay); d <= lastDay; d.setUTCDate(d.getUTCDate() + 1)) {
      const key = d.toISOString().split('T')[0]
      activityByDate[key] = 0
    }
    if (allResults && allResults.length > 0) {
      for (const r of allResults) {
        if (!r.created_at) continue
        const key = normalizeToDateOnly(r.created_at)
        if (key in activityByDate) {
          activityByDate[key] += 1
        }
      }
    }

    // Format recent activity
    const recentActivity = (recentResults || []).map((result: any) => {
      const problem = result.problem_id ? problemMap[result.problem_id] : null
      return {
        id: result.id,
        problem_id: result.problem_id,
        score: result.score || 0,
        created_at: result.created_at,
        date: formatRelativeTime(result.created_at),
        problem: problem
          ? { title: problem.title, difficulty: problem.difficulty }
          : { title: 'Unknown Problem', difficulty: 'Medium' },
      }
    })

    return NextResponse.json({
      profile: {
        full_name: userData.full_name,
        job_title: userData.job_title,
        industry: userData.industry,
        deal_size: userData.deal_size,
        profile_picture: userData.profile_picture || user.picture,
      },
      stats: {
        average_score: userData.average_score || 0,
        total_points: userData.total_points || 0,
        problems_solved: problemsSolved || 0,
        current_streak: currentStreak,
      },
      activityByDate,
      recentActivity,
    })
  } catch (error) {
    console.error('Error in dashboard-data route:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
