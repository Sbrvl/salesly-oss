import { Skeleton } from '@/components/ui/skeleton'

/** Matches the workspace: brief on top, answer and feedback columns below. */
export default function WorkspaceLoading() {
  return (
    <div role="status" aria-label="Loading scenario" className="animate-appear grid gap-8">
      <div className="grid grid-cols-1 gap-4">
        <Skeleton className="h-5 w-64" />
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-16 max-w-[68ch]" />
        <Skeleton className="h-20 max-w-[68ch]" />
      </div>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <Skeleton className="h-60 rounded-lg" />
        <Skeleton className="h-60 rounded-lg" />
      </div>
    </div>
  )
}
