import { NextRequest, NextResponse } from 'next/server'
import { auth0 } from '@/lib/auth0'
import { supabaseAdmin } from '@/lib/supabase'

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth0.getSession(request)

    if (!session || !session.user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const auth0Id = session.user.sub

    // Get the user's UUID from the users table
    const { data: userData, error: userFetchError } = await supabaseAdmin
      .from('users')
      .select('id')
      .eq('auth0_id', auth0Id)
      .order('created_at', { ascending: false })
      .limit(1)

    if (userFetchError) {
      console.error('Error fetching user:', userFetchError)
      return NextResponse.json({ error: 'Failed to fetch user' }, { status: 500 })
    }

    const userRecord = Array.isArray(userData) ? userData[0] : userData

    if (userRecord) {
      // Delete all results for this user (by UUID and auth0_id to cover both cases)
      const { error: resultsDeleteError1 } = await supabaseAdmin
        .from('results')
        .delete()
        .eq('user_id', userRecord.id)

      if (resultsDeleteError1) {
        console.error('Error deleting results by UUID:', resultsDeleteError1)
      }

      // Also try deleting by auth0_id in case some results used that
      const { error: resultsDeleteError2 } = await supabaseAdmin
        .from('results')
        .delete()
        .eq('user_id', auth0Id)

      if (resultsDeleteError2) {
        console.error('Error deleting results by auth0_id:', resultsDeleteError2)
      }
    }

    // Delete the user from the users table
    const { error: userDeleteError } = await supabaseAdmin
      .from('users')
      .delete()
      .eq('auth0_id', auth0Id)

    if (userDeleteError) {
      console.error('Error deleting user:', userDeleteError)
      return NextResponse.json({ error: 'Failed to delete account' }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      message: 'Account deleted successfully',
    })
  } catch (error) {
    console.error('Error deleting account:', error)
    return NextResponse.json(
      { error: 'Failed to delete account' },
      { status: 500 }
    )
  }
}
