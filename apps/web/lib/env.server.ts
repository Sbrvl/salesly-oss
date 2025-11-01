import 'server-only'
import { z } from 'zod'
import { parseEnv } from './parse-env'

const optionalUrl = z
  .union([z.url(), z.literal('')])
  .optional()
  .transform((value) => value || undefined)

export const serverEnv = parseEnv(
  z.object({
    COACH_URL: z.url(),
    // Optional: how server code reaches Supabase when the browser's URL does not work from here
    // (Docker Compose). Empty: NEXT_PUBLIC_SUPABASE_URL.
    SUPABASE_INTERNAL_URL: optionalUrl,
  }),
  {
    COACH_URL: process.env.COACH_URL,
    SUPABASE_INTERNAL_URL: process.env.SUPABASE_INTERNAL_URL,
  },
)
