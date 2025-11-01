'use client'

import { useActionState, useState } from 'react'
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
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { deleteAccount, type DeleteAccountState } from '@/lib/actions/account'

function ConfirmButton({ enabled }: { enabled: boolean }) {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" variant="danger" disabled={!enabled || pending}>
      {pending ? 'Deleting…' : 'Delete everything'}
    </Button>
  )
}

export function DeleteAccountDialog() {
  const [state, action] = useActionState<DeleteAccountState, FormData>(deleteAccount, {})
  const [confirm, setConfirm] = useState('')
  return (
    <Dialog onOpenChange={() => setConfirm('')}>
      <DialogTrigger asChild>
        <Button variant="secondary" className="text-danger">
          Delete account
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete your account?</DialogTitle>
          <DialogDescription>
            Your profile, every attempt, its feedback and your progress are removed for good. This
            cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <form action={action} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="confirm-delete">
              Type <span className="font-mono">delete</span> to confirm
            </Label>
            <Input
              id="confirm-delete"
              name="confirm"
              autoComplete="off"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              aria-describedby={state.error ? 'delete-error' : undefined}
            />
            {state.error && (
              <p id="delete-error" role="alert" className="text-small text-danger">
                {state.error}
              </p>
            )}
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                Cancel
              </Button>
            </DialogClose>
            <ConfirmButton enabled={confirm === 'delete'} />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
