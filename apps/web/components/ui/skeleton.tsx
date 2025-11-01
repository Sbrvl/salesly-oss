import { cn } from '@/lib/utils'

function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden
      className={cn('animate-shimmer bg-sunken rounded-md motion-reduce:animate-none', className)}
      {...props}
    />
  )
}

export { Skeleton }
