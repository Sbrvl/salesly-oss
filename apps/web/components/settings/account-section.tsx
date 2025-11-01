import { SaveProgressCard } from '@/components/save-progress-card'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { DeleteAccountDialog } from './delete-account-dialog'
import { SignOutButton } from './sign-out-button'

export function AccountSection({
  email,
  isAnonymous,
}: {
  email: string | null
  isAnonymous: boolean
}) {
  return (
    <div className="grid gap-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-small text-fg font-medium">{isAnonymous ? 'Guest session' : email}</p>
          <p className="text-small text-muted">
            {isAnonymous
              ? 'Your practice is tied to this browser until you add an email. Signing out loses it.'
              : 'You sign in with a link sent to this address.'}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          {isAnonymous && (
            <Button asChild>
              <Link href="/login?next=/settings">Save progress</Link>
            </Button>
          )}
          <SignOutButton />
        </div>
      </div>
      {isAnonymous && <SaveProgressCard allowLater={false} />}
      <div className="border-border flex items-center justify-between gap-4 rounded-lg border p-4">
        <div>
          <p className="text-small text-fg font-medium">Delete account</p>
          <p className="text-small text-muted">
            Permanently removes your profile, attempts and feedback.
          </p>
        </div>
        <DeleteAccountDialog />
      </div>
    </div>
  )
}
