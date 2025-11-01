import { CheckIcon } from 'lucide-react'
import { Kbd } from '@/components/ui/kbd'
import { cn } from '@/lib/utils'

export type Choice<T extends string | number> = { value: T; label: string; detail: string }

/**
 * A radio group drawn as chunky cards that press down like keys; the number on each card is its
 * keyboard shortcut, and a check pops in on the chosen one.
 */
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
        {choices.map((choice, index) => {
          const checked = value === choice.value
          return (
            <label
              key={choice.value}
              className="border-input bg-surface shadow-pop hover:bg-sunken has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-accent flex cursor-pointer items-start gap-3 rounded-lg border-2 p-4 transition-[translate,box-shadow,background-color,border-color] duration-120 ease-out select-none active:translate-y-[3px] active:shadow-none has-checked:shadow-[0_3px_0_var(--accent-edge)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
            >
              <input
                type="radio"
                name={name}
                value={choice.value}
                checked={checked}
                onChange={() => onChange(choice.value)}
                className="sr-only"
              />
              <span className="grid flex-1 gap-1">
                <span className="text-h3 text-fg">{choice.label}</span>
                <span className="text-small text-muted">{choice.detail}</span>
              </span>
              {checked ? (
                <span className="bg-accent text-accent-fg animate-pop grid size-6 shrink-0 place-items-center rounded-full motion-reduce:animate-none">
                  <CheckIcon className="size-4" strokeWidth={3} aria-hidden />
                </span>
              ) : (
                <Kbd className="hidden sm:inline-flex pointer-coarse:hidden" aria-hidden>
                  {index + 1}
                </Kbd>
              )}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
