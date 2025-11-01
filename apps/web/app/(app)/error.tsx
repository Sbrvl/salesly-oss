'use client'

import { ErrorState } from '@/components/error-state'
import { Pip } from '@/components/pip'

export default function AppError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="grid justify-items-center gap-6 py-12">
      <Pip state="hmm" className="size-16" />
      <ErrorState
        className="w-full max-w-md"
        title="This page did not load"
        description="Your saved attempts are safe. Check your connection and try again."
        onRetry={retry}
      />
    </div>
  )
}
