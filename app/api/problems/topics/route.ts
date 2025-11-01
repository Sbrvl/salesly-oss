import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export async function GET() {
  try {
    // Fetch distinct topics from problems table
    const { data, error } = await supabaseAdmin
      .from('problems')
      .select('topic')
      .not('topic', 'is', null)

    if (error) {
      console.error('Error fetching topics:', error)
      return NextResponse.json(
        { error: 'Failed to fetch topics', details: error.message },
        { status: 500 }
      )
    }

    // Extract unique topics
    const uniqueTopics = Array.from(new Set(data?.map(item => item.topic).filter(Boolean) || []))

    return NextResponse.json({ topics: uniqueTopics })
  } catch (error) {
    console.error('Unexpected error fetching topics:', error)
    return NextResponse.json(
      { error: 'Unexpected error occurred' },
      { status: 500 }
    )
  }
}
