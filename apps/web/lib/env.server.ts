import 'server-only'
import { z } from 'zod'
import { parseEnv } from './parse-env'

export const serverEnv = parseEnv(z.object({ COACH_URL: z.url() }), {
  COACH_URL: process.env.COACH_URL,
})
