import { ListChecksIcon } from 'lucide-react'

/** Before the first answer: what the grader will look for, so the panel is never empty. */
export function GradingPreview({ criteria }: { criteria: string[] }) {
  return (
    <div className="border-border grid gap-4 rounded-lg border border-dashed p-5">
      <div className="flex items-center gap-2">
        <ListChecksIcon className="text-muted size-4" strokeWidth={1.5} aria-hidden />
        <h2 className="text-small text-fg font-medium">What you will be graded on</h2>
      </div>
      <ul className="grid grid-cols-1 gap-2">
        {criteria.map((label) => (
          <li key={label} className="text-small text-muted flex gap-2">
            <span aria-hidden className="bg-border mt-2 size-1 shrink-0 rounded-full" />
            {label}
          </li>
        ))}
      </ul>
      <p className="text-small text-muted">
        Each criterion gets a level, Missing to Strong, and every level above Missing must quote
        your answer. The score comes last.
      </p>
    </div>
  )
}
