import { createBrowserClient } from '@supabase/ssr'
import type { Database } from '@/lib/database.types'
import { publicEnv } from '@/lib/env'

/** Browser Supabase client; calls go out from the visitor's own IP, which Auth rate limits use. */
export function createClient() {
  return createBrowserClient<Database>(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  )
}
