import { NextRequest, NextResponse } from 'next/server'
import { auth0 } from '@/lib/auth0'
import { supabaseAdmin } from '@/lib/supabase'
import { getProblemLookup } from '@/lib/problem-adapter'

export async function POST(request: NextRequest) {
  try {
    // Verify user authentication
    const session = await auth0.getSession(request)

    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { problemId } = body

    if (!problemId) {
      return NextResponse.json({ error: 'problemId is required' }, { status: 400 })
    }

    const userId = session.user.sub // auth0_id
    let resolvedProblemId = problemId

    // Normalize problem id to variant_id when available (results table expects UUIDs)
    try {
      const { column, value } = getProblemLookup(problemId)
      const { data: problemData } = await supabaseAdmin
        .from('problems')
        .select('variant_id, id')
        .eq(column, value)
        .maybeSingle()

      if (problemData?.variant_id) {
        resolvedProblemId = problemData.variant_id
      }
    } catch (lookupError) {
      console.error('Error resolving problem id for attempt:', lookupError)
    }

    // Check if result already exists
    const { data: existingResult } = await supabaseAdmin
      .from('results')
      .select('id')
      .eq('user_id', userId)
      .eq('problem_id', resolvedProblemId)
      .maybeSingle()

    // Only create attempted entry if no result exists yet (don't overwrite solved attempts)
    if (!existingResult) {
      const { error: insertError } = await supabaseAdmin
        .from('results')
        .insert({
          user_id: userId,
          problem_id: resolvedProblemId,
          score: 0, // 0 score indicates attempted but not solved
          feedback: null,
        })

      if (insertError) {
        console.error('Error marking problem as attempted:', insertError)
        // Continue anyway - this is not critical
      }
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error in attempt route:', error)
    return NextResponse.json(
      { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}
