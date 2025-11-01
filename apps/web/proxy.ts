import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import type { Database } from '@/lib/database.types'
import { publicEnv } from '@/lib/env'
import { serverEnv } from '@/lib/env.server'
import { authCookieName, serverSupabaseUrl } from '@/lib/supabase/urls'
import { isAppPath } from '@/lib/navigation'

/**
 * Refreshes the Supabase session on every request and sends signed-out visitors to /login.
 * This is a convenience, not the security boundary: pages and handlers call requireUser().
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })
  const supabase = createServerClient<Database>(
    serverSupabaseUrl(publicEnv.NEXT_PUBLIC_SUPABASE_URL, serverEnv.SUPABASE_INTERNAL_URL),
    publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookieOptions: { name: authCookieName(publicEnv.NEXT_PUBLIC_SUPABASE_URL) },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, cacheHeaders) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          )
          // Stops a CDN from caching a response that sets one user's session cookies.
          Object.entries(cacheHeaders).forEach(([key, value]) => response.headers.set(key, value))
        },
      },
    },
  )

  const { data } = await supabase.auth.getClaims()
  const { pathname, search } = request.nextUrl
  if (data || !isAppPath(pathname)) return response

  const login = new URL('/login', request.url)
  login.searchParams.set('next', pathname + search)
  const redirect = NextResponse.redirect(login)
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie))
  return redirect
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:svg|png|jpg|webp|ico)$).*)',
  ],
}
