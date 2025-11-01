'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useFormStatus } from 'react-dom'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { signOut } from '@/lib/actions/auth'

function SignOutButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" variant="danger" disabled={pending}>
      {pending ? 'Signing out…' : 'Sign out and lose history'}
    </Button>
  )
}

/** Guests have no way back into their account, so signing out asks first and offers the email upgrade. */
export function GuestSignOutDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const pathname = usePathname()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sign out of this guest session?</DialogTitle>
          <DialogDescription>
            A guest account has no email, so once you sign out it cannot be recovered, and neither
            can its attempts and progress. Add an email first to keep them.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="ghost">
              Cancel
            </Button>
          </DialogClose>
          <form action={signOut}>
            <SignOutButton />
          </form>
          <Button asChild>
            <Link
              href={`/login?next=${encodeURIComponent(pathname)}`}
              onClick={() => onOpenChange(false)}
            >
              Save progress with email
            </Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
