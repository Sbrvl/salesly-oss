import { cn } from '@/lib/utils'

/** "Salesly" in the display face, with the highlighter behind "ly". */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'font-display text-fg text-[1.375rem] leading-none font-extrabold tracking-[-0.03em]',
        className,
      )}
    >
      Sales
      <span className="swipe dark:text-brand-fg dark:[background-size:100%_1.1em] dark:[background-position:0_50%]">
        ly
      </span>
    </span>
  )
}
