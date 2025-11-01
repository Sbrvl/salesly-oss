import { cn } from '@/lib/utils'

/** Symbol keys Geist Mono lacks; they fall back to a smaller glyph unless set in the sans face. */
const symbols = new Set(['⌘', '⇧', '⌥', '↵', '↑', '↓'])

function Kbd({ className, children, ...props }: React.ComponentProps<'kbd'>) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        'border-border bg-sunken text-micro text-muted pointer-events-none inline-flex h-5 min-w-5 items-center justify-center rounded-sm border px-1 font-mono tracking-normal select-none',
        typeof children === 'string' && symbols.has(children) && 'font-sans text-[0.75rem]',
        className,
      )}
      {...props}
    >
      {children}
    </kbd>
  )
}

export { Kbd }
