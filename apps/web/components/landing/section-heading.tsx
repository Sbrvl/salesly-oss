import { cn } from '@/lib/utils'

export function SectionHeading({
  id,
  eyebrow,
  title,
  children,
  onInk = false,
  className,
}: {
  id: string
  eyebrow: string
  title: React.ReactNode
  children?: React.ReactNode
  /** Set on the ink block, where text uses the ink palette. */
  onInk?: boolean
  className?: string
}) {
  return (
    <div className={cn('grid max-w-[40rem] gap-4', className)}>
      <p className={cn('text-micro font-mono uppercase', onInk ? 'text-ink-muted' : 'text-muted')}>
        {eyebrow}
      </p>
      <h2 id={id} className={cn('text-display', onInk ? 'text-ink-fg' : 'text-fg')}>
        {title}
      </h2>
      {children && (
        <div
          className={cn(
            'text-body-lg grid max-w-[56ch] gap-3',
            onInk ? 'text-ink-muted' : 'text-muted',
          )}
        >
          {children}
        </div>
      )}
    </div>
  )
}
