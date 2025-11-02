import { NextRequest, NextResponse } from 'next/server'
import { auth0 } from '@/lib/auth0'
import { supabaseAdmin } from '@/lib/supabase'

// Helper function to format date as "Member since MMM YYYY"
function formatMemberSince(dateString: string | null): string {
  if (!dateString) {
    return 'Member since N/A'
  }

  const date = new Date(dateString)
  return `Member since ${date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`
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
      .select(
        'full_name, email, profile_picture, industry, product_description, created_at, total_points, average_score, job_title, deal_size, country, sale_type, linkedin_url, public_email'
      )
      .eq('auth0_id', user.sub)
      .maybeSingle()

    if (userError) {
      console.error('Error fetching user profile:', userError)
      return NextResponse.json({ error: 'Failed to fetch user profile' }, { status: 500 })
    }

    if (!userData) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const totalPoints = userData.total_points || 0
    const averageGrade = userData.average_score || 0

    // Calculate achievements dynamically
    const achievements = [
      {
        icon: '🎯',
        label: 'First Step',
        description: 'Complete your first problem',
        unlocked: totalPoints > 0,
      },
      {
        icon: '⭐',
        label: 'High Performer',
        description: 'Achieve an average grade above 80%',
        unlocked: averageGrade > 0.8,
      },
      {
        icon: '🏆',
        label: 'Veteran',
        description: 'Earn over 1000 total points',
        unlocked: totalPoints > 1000,
      },
    ]

    return NextResponse.json({
      profile: {
        full_name: userData.full_name || null,
        email: userData.email || null,
        profile_picture: userData.profile_picture || user.picture || null,
        industry: userData.industry || null,
        product_description: userData.product_description || null,
        created_at: userData.created_at || null,
        member_since: formatMemberSince(userData.created_at),
        job_title: userData.job_title || null,
        deal_size: userData.deal_size || null,
        country: userData.country || null,
        sale_type: userData.sale_type || null,
        linkedin_url: userData.linkedin_url || null,
        public_email: userData.public_email || null,
      },
      stats: {
        total_points: totalPoints,
        average_score: averageGrade,
      },
      achievements,
    })
  } catch (error) {
    console.error('Error in profile route:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await auth0.getSession(request)

    if (!session || !session.user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const body = await request.json()
    const { profileData } = body

    const userEmail = session.user.email
    if (!userEmail) {
      return NextResponse.json({ error: 'User email not found' }, { status: 400 })
    }

    const updatePayload: Record<string, unknown> = {
      email: userEmail,
      auth0_id: session.user.sub,
      profile_picture: profileData.profilePicture,
      full_name: profileData.fullName,
      job_title: profileData.jobTitle,
      country: profileData.country,
      industry: profileData.industry,
      sale_type: profileData.saleType,
      deal_size: profileData.dealSize,
      product_description: profileData.productDescription,
      updated_at: new Date().toISOString(),
    }
    if (profileData.linkedinUrl !== undefined) updatePayload.linkedin_url = profileData.linkedinUrl || null
    if (profileData.publicEmail !== undefined) updatePayload.public_email = profileData.publicEmail || null

    // Update user in Supabase
    const { data, error: supabaseError } = await supabaseAdmin
      .from('users')
      .upsert(
        updatePayload,
        {
          onConflict: 'auth0_id',
        }
      )
      .select()
      .single()

    if (supabaseError) {
      console.error('Error updating user in Supabase:', supabaseError)
      return NextResponse.json(
        { error: 'Failed to update profile', details: supabaseError.message },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      message: 'Profile updated successfully',
      user: data,
    })
  } catch (error) {
    console.error('Error updating profile:', error)
    return NextResponse.json(
      { error: 'Failed to update profile' },
      { status: 500 }
    )
  }
}
