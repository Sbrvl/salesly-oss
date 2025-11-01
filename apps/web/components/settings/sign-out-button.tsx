'use client'

import { useShell } from '@/components/shell/shell-provider'
import { Button } from '@/components/ui/button'

export function SignOutButton() {
  const { requestSignOut, signingOut } = useShell()
  return (
    <Button variant="secondary" disabled={signingOut} onClick={requestSignOut}>
      {signingOut ? 'Signing out…' : 'Sign out'}
    </Button>
  )
}
