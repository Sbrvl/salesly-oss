import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon
  title: string
  description: string
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('mx-auto flex max-w-90 flex-col items-center py-16 text-center', className)}>
      <Icon className="text-muted size-6" strokeWidth={1.5} aria-hidden />
      <h2 className="text-h3 text-fg mt-4">{title}</h2>
      <p className="text-small text-muted mt-1">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
