'use client'

import { ArrowRightIcon } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { Button } from '@/components/ui/button'

/** Reloads the round from the server, which moves on to the next ungraded moment. */
export function NextMoment({ last }: { last: boolean }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <Button
      className="justify-self-start"
      disabled={pending}
      onClick={() => startTransition(() => router.refresh())}
    >
      {last ? 'See the round summary' : 'Next moment'}
      <ArrowRightIcon aria-hidden />
    </Button>
  )
}
