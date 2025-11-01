'use client'

import { MailCheckIcon } from 'lucide-react'
import { useActionState, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { saveGuestEmail, type SaveProgressState } from '@/lib/actions/auth'
import { cn } from '@/lib/utils'

/** Session key the practice workspace can read to keep the card hidden after "Later". */
export const saveProgressLaterKey = 'salesly:save-progress-later'

function SendButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" disabled={pending}>
      {pending ? 'Sending…' : 'Email me a link'}
    </Button>
  )
}

/**
 * Asks a guest for an email so their attempts outlive this browser. Shown after the first
 * evaluation in the workspace, and on the settings page for as long as the account is a guest.
 */
export function SaveProgressCard({
  allowLater = true,
  onLater,
  className,
}: {
  allowLater?: boolean
  onLater?: () => void
  className?: string
}) {
  const [state, action] = useActionState<SaveProgressState, FormData>(
    async (previous, formData) => {
      const next = await saveGuestEmail(previous, formData)
      // The page re-renders as a full account and may drop this card, so confirm with a toast.
      if (next.status === 'saved') toast.success(`Progress saved to ${next.message}`)
      return next
    },
    { status: 'idle' },
  )
  const [later, setLater] = useState(false)
  if (later) return null

  if (state.status === 'sent' || state.status === 'saved') {
    return (
      <div
        role="status"
        className={cn('border-border bg-surface rounded-lg border p-4', className)}
      >
        <MailCheckIcon className="text-accent-text size-5" aria-hidden />
        <p className="text-body text-fg mt-3 font-medium">
          {state.status === 'sent' ? 'Check your inbox' : 'Progress saved'}
        </p>
        <p className="text-small text-muted mt-1">
          {state.status === 'sent'
            ? `Open the link we sent to ${state.message} to keep this account and everything in it.`
            : `Sign in with ${state.message} from any browser to pick up where you left off.`}
        </p>
      </div>
    )
  }

  const error = state.status === 'error' ? state.message : undefined
  return (
    <section
      aria-labelledby="save-progress-title"
      className={cn('border-border bg-surface shadow-raised rounded-lg border p-4', className)}
    >
      <h2 id="save-progress-title" className="text-h3 text-fg">
        Save your progress
      </h2>
      <p className="text-small text-muted mt-1">
        You are practising as a guest, so your history is only reachable from this browser. Add an
        email to keep it. No password.
      </p>
      <form action={action} className="mt-4 grid gap-2">
        <Label htmlFor="save-email" className="sr-only">
          Email
        </Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id="save-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@company.com"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'save-email-error' : undefined}
          />
          <SendButton />
          {allowLater && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                sessionStorage.setItem(saveProgressLaterKey, '1')
                setLater(true)
                onLater?.()
              }}
            >
              Later
            </Button>
          )}
        </div>
        {error && (
          <p id="save-email-error" className="text-small text-danger">
            {error}
          </p>
        )}
      </form>
    </section>
  )
}
