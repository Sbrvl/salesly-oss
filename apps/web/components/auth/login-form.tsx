'use client'

import { MailCheckIcon } from 'lucide-react'
import Link from 'next/link'
import { useActionState, useState, useTransition } from 'react'
import { useFormStatus } from 'react-dom'
import { ErrorState } from '@/components/error-state'
import { Turnstile, turnstileUnavailable } from '@/components/turnstile'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { sendMagicLink, type MagicLinkState } from '@/lib/actions/auth'
import { ensureGuestSession } from '@/lib/auth-flows'
import { publicEnv } from '@/lib/env'
import { createClient } from '@/lib/supabase/client'

const captchaSiteKey = publicEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY

function SubmitButton({ children }: { children: string }) {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" size="lg" disabled={pending} className="w-full">
      {pending ? 'One moment…' : children}
    </Button>
  )
}

/**
 * Signs a visitor in as a guest from the browser, like onboarding does, so Supabase's per-IP
 * limit and the optional Turnstile check see the visitor rather than the app server.
 */
function GuestSignIn({ next }: { next: string }) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const [captchaKey, setCaptchaKey] = useState(0)

  function signIn() {
    setError(null)
    startTransition(async () => {
      const { error: signInError } = await ensureGuestSession(createClient().auth, captchaToken)
      if (signInError) {
        setCaptchaToken(null)
        setCaptchaKey((key) => key + 1)
        setError('Guest sessions are unavailable right now. Sign in with your email instead.')
        return
      }
      // A full load, so the server renders the next page with the new session cookies.
      window.location.assign(next)
    })
  }

  return (
    <div className="grid gap-3">
      {captchaSiteKey && (
        <Turnstile
          key={captchaKey}
          siteKey={captchaSiteKey}
          onToken={setCaptchaToken}
          onError={() => setError(turnstileUnavailable)}
        />
      )}
      <Button
        type="button"
        size="lg"
        variant="secondary"
        disabled={pending || (Boolean(captchaSiteKey) && !captchaToken)}
        onClick={signIn}
        className="w-full"
      >
        {pending ? 'One moment…' : 'Continue as guest'}
      </Button>
      <p className="text-small text-muted">
        Practise right away. Add your email later to keep your history.
      </p>
      <p role="alert" className="text-small text-danger empty:hidden">
        {error}
      </p>
    </div>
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
        <MailCheckIcon className="text-accent-text size-5" aria-hidden />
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
      <div
        className="text-micro text-muted flex items-center gap-3 font-mono uppercase"
        aria-hidden
      >
        <span className="bg-border h-px flex-1" />
        or
        <span className="bg-border h-px flex-1" />
      </div>
      {isGuest ? (
        <Button asChild size="lg" variant="secondary" className="w-full">
          <Link href={next}>Keep practising as a guest</Link>
        </Button>
      ) : (
        <GuestSignIn next={next} />
      )}
    </div>
  )
}
