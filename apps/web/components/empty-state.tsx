import { Pip, type PipState } from '@/components/pip'
import { cn } from '@/lib/utils'

/** A sunken card with Pip, one line of copy and at most one action. */
export function EmptyState({
  mood = 'idle',
  title,
  description,
  action,
  className,
}: {
  mood?: PipState
  title: string
  description: string
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'bg-sunken flex flex-col items-center rounded-lg px-6 py-12 text-center',
        className,
      )}
    >
      <Pip state={mood} className="size-16" />
      <h2 className="text-h3 text-fg mt-5">{title}</h2>
      <p className="text-small text-muted mt-1 max-w-80">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
