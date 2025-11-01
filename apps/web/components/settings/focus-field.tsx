import type { PracticeKind } from '@/lib/scenarios'
import { kindLabels } from '@/lib/scenarios'

const descriptions: Record<PracticeKind, string> = {
  sales: 'Objections, discovery and closing',
  interview: 'Behavioural and role questions',
}

/** Native radios styled as a segmented control: keyboard and form behaviour come for free. */
export function FocusField({ defaultValue }: { defaultValue: PracticeKind }) {
  return (
    <fieldset className="grid gap-2">
      <legend className="text-small text-fg mb-2 font-medium">Focus</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {(Object.keys(kindLabels) as PracticeKind[]).map((kind) => (
          <label
            key={kind}
            className="border-border bg-surface hover:bg-hover has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-accent flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors duration-120 has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
          >
            <input
              type="radio"
              name="focus"
              value={kind}
              defaultChecked={kind === defaultValue}
              className="mt-1 accent-(--accent) focus-visible:outline-none"
            />
            <span className="grid">
              <span className="text-small text-fg font-medium">{kindLabels[kind]}</span>
              <span className="text-small text-muted">{descriptions[kind]}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
