import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { cache } from 'react'
import type { Database } from '@/lib/database.types'
import { publicEnv } from '@/lib/env'
import { serverEnv } from '@/lib/env.server'
import { authCookieName, serverSupabaseUrl } from './urls'

/** Request-scoped Supabase client acting as the signed-in user, so every query goes through RLS. */
export const createClient = cache(async () => {
  const cookieStore = await cookies()
  return createServerClient<Database>(
    serverSupabaseUrl(publicEnv.NEXT_PUBLIC_SUPABASE_URL, serverEnv.SUPABASE_INTERNAL_URL),
    publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookieOptions: { name: authCookieName(publicEnv.NEXT_PUBLIC_SUPABASE_URL) },
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            )
          } catch {
            // Server Components cannot write cookies; proxy.ts refreshes the session instead.
          }
        },
      },
    },
  )
})
