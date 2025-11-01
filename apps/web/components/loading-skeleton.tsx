import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

/** Layout-matched placeholders. They fade in after 300ms so fast loads show nothing. */
function Delayed({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div role="status" aria-label="Loading" className={cn('animate-appear', className)}>
      {children}
    </div>
  )
}

export function PageHeaderSkeleton() {
  return (
    <Delayed className="mb-8 grid gap-3">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-5 w-96 max-w-full" />
    </Delayed>
  )
}

export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <Delayed className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className="h-36 rounded-lg" />
      ))}
    </Delayed>
  )
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <Delayed className="grid gap-px">
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-9 rounded-none" />
      ))}
    </Delayed>
  )
}
