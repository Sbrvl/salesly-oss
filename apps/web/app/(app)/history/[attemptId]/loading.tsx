import { Skeleton } from '@/components/ui/skeleton'

export default function AttemptLoading() {
  return (
    <div role="status" aria-label="Loading attempt" className="animate-appear grid gap-6">
      <Skeleton className="h-5 w-56" />
      <Skeleton className="h-8 w-1/2" />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <Skeleton className="h-48 rounded-lg" />
        <Skeleton className="h-72 rounded-lg" />
      </div>
    </div>
  )
}
