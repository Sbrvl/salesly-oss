import type { z } from 'zod'

/** Parses environment variables and fails with one readable message listing every problem. */
export function parseEnv<T extends z.ZodType>(
  schema: T,
  source: Record<string, string | undefined>,
): z.infer<T> {
  const result = schema.safeParse(source)
  if (result.success) return result.data
  const problems = result.error.issues.map(
    (issue) => `  - ${issue.path.join('.')}: ${issue.message}`,
  )
  throw new Error(
    [
      'Invalid environment variables:',
      ...problems,
      'See .env.example at the repository root.',
    ].join('\n'),
  )
}
