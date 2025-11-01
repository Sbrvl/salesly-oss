/**
 * Server code may reach Supabase under another URL than the browser, as inside Docker Compose,
 * where 127.0.0.1 is the container itself. SUPABASE_INTERNAL_URL covers that case.
 */
export function serverSupabaseUrl(publicUrl: string, internalUrl: string | undefined): string {
  return internalUrl ?? publicUrl
}

/**
 * The session cookie name supabase-js derives from the public URL. Server clients set it
 * explicitly so that, when they use an internal URL, they still read the browser's session.
 */
export function authCookieName(publicUrl: string): string {
  return `sb-${new URL(publicUrl).hostname.split('.')[0]}-auth-token`
}
