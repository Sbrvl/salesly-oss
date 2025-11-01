import { Kbd } from '@/components/ui/kbd'
import { cn } from '@/lib/utils'

export type Choice<T extends string | number> = { value: T; label: string; detail: string }

/** A radio group drawn as large cards; the number on each card is its keyboard shortcut. */
export function ChoiceCards<T extends string | number>({
  name,
  legend,
  choices,
  value,
  onChange,
  columns = 2,
}: {
  name: string
  legend: string
  choices: Choice<T>[]
  value: T | null
  onChange: (value: T) => void
  columns?: 2 | 3
}) {
  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <div className={cn('grid gap-3', columns === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}>
        {choices.map((choice, index) => (
          <label
            key={choice.value}
            className="border-border bg-surface shadow-raised hover:border-input has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-accent relative flex min-h-20 cursor-pointer flex-col justify-between gap-4 rounded-lg border p-4 transition-[border-color,background-color,transform] duration-180 ease-out active:scale-[0.99] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 sm:min-h-28"
          >
            <input
              type="radio"
              name={name}
              value={choice.value}
              checked={value === choice.value}
              onChange={() => onChange(choice.value)}
              className="sr-only"
            />
            <Kbd className="hidden self-end sm:inline-flex" aria-hidden>
              {index + 1}
            </Kbd>
            <span className="grid gap-1">
              <span className="text-h3 text-fg">{choice.label}</span>
              <span className="text-small text-muted">{choice.detail}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
