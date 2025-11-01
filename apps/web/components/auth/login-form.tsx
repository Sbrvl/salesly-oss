'use client'

import { MailCheckIcon } from 'lucide-react'
import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { ErrorState } from '@/components/error-state'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { continueAsGuest, sendMagicLink, type MagicLinkState } from '@/lib/actions/auth'

function SubmitButton({ children, variant }: { children: string; variant?: 'secondary' }) {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" size="lg" variant={variant} disabled={pending} className="w-full">
      {pending ? 'One moment…' : children}
    </Button>
  )
}

export function LoginForm({
  next,
  error,
  isGuest,
}: {
  next: string
  error?: string
  isGuest: boolean
}) {
  const [state, action] = useActionState<MagicLinkState, FormData>(sendMagicLink, {
    status: 'idle',
  })

  if (state.status === 'sent') {
    return (
      <div role="status" className="border-border bg-surface rounded-lg border p-5">
        <MailCheckIcon className="text-accent size-5" aria-hidden />
        <p className="text-body text-fg mt-3 font-medium">Check your inbox</p>
        <p className="text-small text-muted mt-1">
          {state.linkedGuest
            ? `Open the link we sent to ${state.message} to save your guest history to it.`
            : `We sent a sign-in link to ${state.message}. It works once and expires in an hour.`}
        </p>
      </div>
    )
  }

  const fieldError = state.status === 'error' ? state.message : undefined
  return (
    <div className="grid gap-6">
      {error && <ErrorState title="Could not sign you in" description={error} />}
      <form action={action} className="grid gap-3">
        <input type="hidden" name="next" value={next} />
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@company.com"
          aria-invalid={fieldError ? true : undefined}
          aria-describedby={fieldError ? 'email-error' : undefined}
        />
        {fieldError && (
          <p id="email-error" className="text-small text-danger">
            {fieldError}
          </p>
        )}
        <SubmitButton>{isGuest ? 'Save my progress' : 'Email me a sign-in link'}</SubmitButton>
      </form>
      <div className="text-micro text-muted flex items-center gap-3 uppercase" aria-hidden>
        <span className="bg-border h-px flex-1" />
        or
        <span className="bg-border h-px flex-1" />
      </div>
      <form action={continueAsGuest} className="grid gap-2">
        <input type="hidden" name="next" value={next} />
        <SubmitButton variant="secondary">
          {isGuest ? 'Keep practising as a guest' : 'Continue as guest'}
        </SubmitButton>
        {!isGuest && (
          <p className="text-small text-muted text-center">
            Practise right away. Add your email later to keep your history.
          </p>
        )}
      </form>
    </div>
  )
}
