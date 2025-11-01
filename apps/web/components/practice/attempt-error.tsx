import Link from 'next/link'
import { ErrorState } from '@/components/error-state'
import { Button } from '@/components/ui/button'
import type { AttemptError } from '@/lib/feedback/errors'

/** The failure, what is safe (the answer), and the one action that helps. */
export function AttemptErrorNotice({
  error,
  onRetry,
  returnTo,
}: {
  error: AttemptError
  onRetry: () => void
  returnTo: string
}) {
  if (error.kind === 'auth') {
    return (
      <div className="grid grid-cols-1 gap-2">
        <ErrorState title={error.title} description={error.message} />
        <Button asChild variant="secondary" size="sm" className="justify-self-start">
          <Link href={`/login?next=${encodeURIComponent(returnTo)}`}>Sign in again</Link>
        </Button>
      </div>
    )
  }
  const retryable = !['rate_limit', 'budget', 'invalid', 'too_short'].includes(error.kind)
  return (
    <ErrorState
      title={error.title}
      description={error.message}
      onRetry={retryable ? onRetry : undefined}
    />
  )
}
