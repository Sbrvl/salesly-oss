import { NextRequest, NextResponse } from 'next/server';
import { auth0 } from '@/lib/auth0';

export async function GET(request: NextRequest) {
  try {
    const session = await auth0.getSession(request);
    
    if (!session || !session.user) {
      return NextResponse.json(null);
    }
    
    return NextResponse.json(session.user);
  } catch (error) {
    console.error('Error getting user profile:', error);
    return NextResponse.json(null);
  }
}
