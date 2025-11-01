import { cn } from '@/lib/utils'

export function SectionHeading({
  id,
  eyebrow,
  title,
  children,
  className,
}: {
  id: string
  eyebrow: string
  title: string
  children?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('grid max-w-[40rem] gap-4', className)}>
      <p className="text-micro text-accent uppercase">{eyebrow}</p>
      <h2 id={id} className="text-display text-fg font-serif font-normal tracking-[-0.01em]">
        {title}
      </h2>
      {children && <div className="text-body text-muted grid max-w-[56ch] gap-3">{children}</div>}
    </div>
  )
}
