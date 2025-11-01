import { cn } from '@/lib/utils'

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('size-6 shrink-0', className)}>
      <rect width="32" height="32" rx="7" className="fill-accent" />
      <path
        d="M21 11.6C20.2 10 18.4 9 16 9c-3 0-5 1.5-5 3.6 0 4.9 10 2.9 10 7.6 0 2.1-2.1 3.8-5.2 3.8-2.4 0-4.4-1-5.3-2.8"
        fill="none"
        strokeWidth="2.6"
        strokeLinecap="round"
        className="stroke-accent-fg"
      />
    </svg>
  )
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('text-body text-fg inline-flex items-center gap-2 font-medium', className)}>
      <LogoMark />
      Salesly
    </span>
  )
}
