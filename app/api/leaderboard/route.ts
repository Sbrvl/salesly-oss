import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const country = searchParams.get('country')
    const industry = searchParams.get('industry')
    const saleType = searchParams.get('sale_type')

    // Build query with filters - include average_score from users table
    let query = supabaseAdmin
      .from('users')
      .select('id, auth0_id, full_name, profile_picture, total_points, average_score, country, industry, sale_type, linkedin_url, public_email')
      .order('total_points', { ascending: false })

    // Apply filters if provided
    if (country) {
      query = query.eq('country', country)
    }
    if (industry) {
      query = query.eq('industry', industry)
    }
    if (saleType) {
      query = query.eq('sale_type', saleType)
    }

    const { data: users, error } = await query

    if (error) {
      console.error('Error fetching leaderboard:', error)
      return NextResponse.json(
        { error: 'Failed to fetch leaderboard', details: error.message },
        { status: 500 }
      )
    }

    if (!users || users.length === 0) {
      return NextResponse.json([])
    }

    // Calculate average_score for each user from results table
    // Since results.user_id may use auth0_id (based on evaluate route fallback), query with auth0_id
    const auth0Ids = users.map((u: any) => u.auth0_id).filter(Boolean)
    const userIds = users.map((u: any) => u.id)
    
    // Try querying with auth0_id first (since that's what evaluate route uses)
    let allResults: any[] = []
    let resultsError: any = null
    
    if (auth0Ids.length > 0) {
      const { data: resultsWithAuth0, error: auth0Error } = await supabaseAdmin
        .from('results')
        .select('user_id, score')
        .in('user_id', auth0Ids)
      
      if (!auth0Error && resultsWithAuth0 && resultsWithAuth0.length > 0) {
        allResults = resultsWithAuth0
      } else {
        // Fallback: try with UUID if auth0_id query fails or returns no results
        const { data: resultsWithUuid, error: uuidError } = await supabaseAdmin
          .from('results')
          .select('user_id, score')
          .in('user_id', userIds)
        
        if (!uuidError && resultsWithUuid) {
          allResults = resultsWithUuid
        } else {
          resultsError = uuidError || auth0Error
        }
      }
    } else {
      // Fallback to UUID if no auth0_ids available
      const { data: resultsWithUuid, error: uuidError } = await supabaseAdmin
        .from('results')
        .select('user_id, score')
        .in('user_id', userIds)
      
      if (!uuidError && resultsWithUuid) {
        allResults = resultsWithUuid
      } else {
        resultsError = uuidError
      }
    }

    if (resultsError) {
      console.error('Error fetching results for average_score calculation:', resultsError)
      // Continue with average_score from users table if results fetch fails
    }

    // Create mapping: auth0_id -> user for results lookup
    const userByAuth0Id: Record<string, any> = {}
    const userById: Record<string, any> = {}
    users.forEach((u: any) => {
      if (u.auth0_id) userByAuth0Id[u.auth0_id] = u
      userById[u.id] = u
    })

    // Calculate average_score for each user from results
    const resultsByUserId: Record<string, number[]> = {}
    if (allResults) {
      allResults.forEach((result: any) => {
        // Find which user this result belongs to (by auth0_id or UUID)
        const user = userByAuth0Id[result.user_id] || userById[result.user_id]
        if (user) {
          const key = user.id // Use UUID as key for consistency
          if (!resultsByUserId[key]) {
            resultsByUserId[key] = []
          }
          if (result.score !== null && result.score !== undefined) {
            resultsByUserId[key].push(result.score)
          }
        }
      })
    }

    // Add average_score and rank to each user
    // Prefer calculated average_score from results, fallback to stored average_score from users table
    const rankedData = (users || []).map((user: any, index: number) => {
      const userResults = resultsByUserId[user.id] || []
      const calculatedAverage = userResults.length > 0
        ? userResults.reduce((sum: number, score: number) => sum + score, 0) / userResults.length / 100
        : 0
      
      // Use calculated average if available, otherwise use stored average_score from users table
      const averageScore = calculatedAverage > 0 ? calculatedAverage : (user.average_score || 0)

      return {
        ...user,
        average_score: averageScore,
        rank: index + 1,
      }
    })

    return NextResponse.json(rankedData)
  } catch (error) {
    console.error('Unexpected error fetching leaderboard:', error)
    return NextResponse.json(
      { error: 'Unexpected error occurred' },
      { status: 500 }
    )
  }
}
