import { cn } from '@/lib/utils'

function Kbd({ className, ...props }: React.ComponentProps<'kbd'>) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        'border-border bg-sunken text-micro text-muted pointer-events-none inline-flex h-5 min-w-5 items-center justify-center rounded-sm border px-1 font-mono tracking-normal select-none',
        className,
      )}
      {...props}
    />
  )
}

export { Kbd }
