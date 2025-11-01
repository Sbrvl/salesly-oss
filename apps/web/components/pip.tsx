import { cn } from '@/lib/utils'

export type PipState = 'idle' | 'listening' | 'thinking' | 'cheering' | 'hmm'

// One quotation-mark glyph: a ball with a tail sweeping up and right, outlined by drawing the
// same shapes twice, ink underneath and wider, Marigold on top.
function Glyph({
  x,
  className,
  children,
}: {
  x: number
  className: string
  children?: React.ReactNode
}) {
  const tail = `M${x + 6.5} 26C${x + 6.5} 16.5 ${x + 11} 10 ${x + 19} 7.5`
  return (
    <g className={cn('pip-glyph', className)}>
      <path d={tail} fill="none" stroke="var(--brand-fg)" strokeWidth={9} strokeLinecap="round" />
      <circle cx={x + 15} cy={26} r={10.5} fill="var(--brand-fg)" />
      <path d={tail} fill="none" stroke="var(--brand)" strokeWidth={5} strokeLinecap="round" />
      <circle cx={x + 15} cy={26} r={8.5} fill="var(--brand)" />
      {children}
    </g>
  )
}

/**
 * Pip, the quote-mark mascot: decorative, so hidden from assistive technology. It lives in
 * onboarding, empty states and grading progress, never on a feedback report.
 */
export function Pip({ state = 'idle', className }: { state?: PipState; className?: string }) {
  return (
    <svg
      viewBox="0 0 48 40"
      aria-hidden
      data-state={state}
      className={cn('pip size-12 shrink-0', className)}
    >
      <Glyph x={20} className="pip-right" />
      {/* The face sits on the front glyph so it moves with it. */}
      <Glyph x={0} className="pip-left">
        <circle className="pip-eye" cx={12} cy={25} r={1.7} fill="var(--brand-fg)" />
        <circle className="pip-eye pip-eye-right" cx={18} cy={25} r={1.7} fill="var(--brand-fg)" />
        <path
          className="pip-smile"
          d="M12.5 29.2q2.5 2 5 0"
          fill="none"
          stroke="var(--brand-fg)"
          strokeWidth={1.4}
          strokeLinecap="round"
        />
      </Glyph>
    </svg>
  )
}
