'use client'

import { ErrorState } from '@/components/error-state'

export default function AppError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <ErrorState
      title="This page did not load"
      description="Your saved attempts are safe. Check your connection and try again."
      onRetry={retry}
    />
  )
}
