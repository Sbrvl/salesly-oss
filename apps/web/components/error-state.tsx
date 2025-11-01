'use client'

import { CircleAlertIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/** Inline error where the user's work is affected: plain cause, what is safe, and a retry. */
export function ErrorState({
  title = 'Something went wrong',
  description,
  onRetry,
  retryLabel = 'Retry',
  className,
}: {
  title?: string
  description: string
  onRetry?: () => void
  retryLabel?: string
  className?: string
}) {
  return (
    <div
      role="alert"
      className={cn(
        'border-border bg-surface flex items-start gap-3 rounded-lg border p-4',
        className,
      )}
    >
      <CircleAlertIcon className="text-danger mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="grid flex-1 gap-1">
        <p className="text-small text-fg font-medium">{title}</p>
        <p className="text-small text-muted">{description}</p>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          {retryLabel}
        </Button>
      )}
    </div>
  )
}
