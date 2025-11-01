/** Validates environment variables when the server boots, so a missing value fails fast and clearly. */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./lib/env')
    await import('./lib/env.server')
  }
}
