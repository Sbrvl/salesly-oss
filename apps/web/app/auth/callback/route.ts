import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { safeNextPath } from '@/lib/navigation'
import { createClient } from '@/lib/supabase/server'

const otpType = z.enum(['magiclink', 'email', 'signup', 'invite', 'email_change'])

/** Lands magic links: PKCE `code` by default, or `token_hash` from a custom email template. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const next = safeNextPath(searchParams.get('next'))
  const code = searchParams.get('code')
  const tokenHash = searchParams.get('token_hash')
  const type = otpType.safeParse(searchParams.get('type'))
  const supabase = await createClient()

  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && type.success
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type.data })
      : { error: new Error('missing code') }

  return NextResponse.redirect(new URL(error ? '/login?error=link' : next, request.url))
}
