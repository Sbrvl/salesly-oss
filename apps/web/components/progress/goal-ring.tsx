import { goalProgress } from '@/lib/progress'

const radius = 34
const circumference = 2 * Math.PI * radius

/** Attempts this week against the weekly goal; the ring fills, the numbers say it. */
export function GoalRing({ done, goal }: { done: number; goal: number }) {
  const progress = goalProgress(done, goal)
  const met = done >= goal
  return (
    <section
      aria-labelledby="goal-heading"
      className="bg-surface border-border flex items-center gap-5 rounded-lg border p-5"
    >
      <svg viewBox="0 0 80 80" className="size-20 shrink-0 -rotate-90" aria-hidden>
        <circle cx="40" cy="40" r={radius} fill="none" strokeWidth="6" className="stroke-sunken" />
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - progress)}
          className="stroke-accent transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none"
        />
      </svg>
      <div className="grid grid-cols-1 gap-1">
        <h2 id="goal-heading" className="text-micro text-muted font-mono uppercase">
          This week
        </h2>
        <p className="text-fg">
          <span className="font-display text-[1.75rem] leading-none font-extrabold tabular-nums">
            {done}
          </span>
          <span className="text-muted font-mono"> / {goal}</span>
          <span className="text-small text-muted"> graded attempts</span>
        </p>
        <p className="text-small text-muted">
          {met ? 'Goal met. Anything more is a bonus.' : `${goal - done} to go before Sunday.`}
        </p>
      </div>
    </section>
  )
}
