import { NextResponse } from 'next/server'
import { countries, industries, saleTypes } from '@/lib/onboarding-constants'

export async function GET() {
  try {
    // Return predefined options from onboarding constants
    return NextResponse.json({
      countries,
      industries,
      saleTypes,
    })
  } catch (error) {
    console.error('Error fetching filter options:', error)
    return NextResponse.json(
      { error: 'Failed to fetch filter options', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}
