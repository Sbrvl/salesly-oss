import { cn } from '@/lib/utils'

function Input({ className, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      data-slot="input"
      className={cn(
        'border-input bg-surface text-body text-fg placeholder:text-muted aria-invalid:border-danger h-9 w-full min-w-0 rounded-sm border px-3 transition-colors duration-120 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
}

export { Input }
