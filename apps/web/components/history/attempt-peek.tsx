'use client'

import { ExternalLinkIcon } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ErrorState } from '@/components/error-state'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { loadAttempt } from '@/lib/actions/attempts'
import type { AttemptDetail } from '@/lib/data/attempts'
import { AttemptDetailView } from './attempt-detail'

type Loaded = { id: string; detail: AttemptDetail | null } | { id: string; failed: true }

/** Side peek over the history table: the attempt's detail without leaving the list. */
export function AttemptPeek({
  attemptId,
  onClose,
}: {
  attemptId: string | null
  onClose: () => void
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!attemptId) return
    let current = true
    loadAttempt(attemptId).then(
      (detail) => current && setLoaded({ id: attemptId, detail }),
      () => current && setLoaded({ id: attemptId, failed: true }),
    )
    return () => {
      current = false
    }
  }, [attemptId, attempt])

  const ready = loaded && loaded.id === attemptId ? loaded : null
  return (
    <Dialog open={attemptId !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="data-[state=open]:slide-in-from-right-4 top-0 right-0 left-auto h-dvh w-full max-w-2xl translate-x-0 content-start overflow-y-auto rounded-none p-6 sm:rounded-l-lg">
        <DialogTitle className="sr-only">Attempt detail</DialogTitle>
        <DialogDescription className="sr-only">
          Feedback for one of your past attempts.
        </DialogDescription>
        {attemptId && (
          <Button asChild variant="ghost" size="sm" className="text-muted mr-8 justify-self-end">
            <Link href={`/history/${attemptId}`}>
              Open as page <ExternalLinkIcon aria-hidden />
            </Link>
          </Button>
        )}
        {!ready ? (
          <div role="status" aria-label="Loading" className="grid grid-cols-1 gap-4">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-32" />
            <Skeleton className="h-24" />
          </div>
        ) : 'failed' in ready ? (
          <ErrorState
            description="This attempt could not be loaded."
            onRetry={() => setAttempt((n) => n + 1)}
          />
        ) : ready.detail ? (
          <AttemptDetailView detail={ready.detail} />
        ) : (
          <p className="text-small text-muted">This attempt no longer exists.</p>
        )}
      </DialogContent>
    </Dialog>
  )
}
