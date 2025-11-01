import { NextRequest, NextResponse } from 'next/server'
import { auth0 } from '@/lib/auth0'
import { supabaseAdmin } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  try {
    // Verify user authentication
    const session = await auth0.getSession(request)

    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userId = session.user.sub // auth0_id

    // Fetch all results for this user
    const { data: results, error } = await supabaseAdmin
      .from('results')
      .select('problem_id, score')
      .eq('user_id', userId)

    if (error) {
      console.error('Error fetching results:', error)
      return NextResponse.json(
        { error: 'Failed to fetch problem statuses', details: error.message },
        { status: 500 }
      )
    }

    // Map problem_id to status
    // solved: has score (submitted evaluation)
    // attempted: has result but no score or score is 0/null (started but not submitted)
    // todo: no result exists (default)
    const statusMap: Record<string, 'solved' | 'attempted' | 'todo'> = {}

    if (results && results.length > 0) {
      results.forEach((result: any) => {
        const problemId = result.problem_id
        // If score exists and is > 0, it's solved; otherwise attempted
        if (result.score && result.score > 0) {
          statusMap[problemId] = 'solved'
        } else {
          // Has result record but no score means attempted
          statusMap[problemId] = 'attempted'
        }
      })
    }

    return NextResponse.json({ statuses: statusMap })
  } catch (error) {
    console.error('Unexpected error in /api/problems/status:', error)
    return NextResponse.json(
      { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}
