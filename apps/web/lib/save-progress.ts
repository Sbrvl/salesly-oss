/**
 * Whether an email change on a guest took effect at once (email confirmation off) rather than
 * waiting on a link. GoTrue stores the address lowercased, so compare without case.
 */
export function emailSavedNow(
  user: { is_anonymous?: boolean; email?: string | null },
  requested: string,
): boolean {
  return !user.is_anonymous || user.email?.toLowerCase() === requested.toLowerCase()
}
