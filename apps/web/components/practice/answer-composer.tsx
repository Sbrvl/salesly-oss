'use client'

import { Kbd } from '@/components/ui/kbd'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { wordsNeeded } from '@/lib/schemas'

const count = new Intl.NumberFormat('en')

// Stable, so React calls it once on mount: a phone still opens on the buyer and the brief.
const focusWithoutScrolling = (field: HTMLTextAreaElement | null) =>
  field?.focus({ preventScroll: true })

/** The text answer: Cmd/Ctrl+Enter submits; the count turns to a warning near the limit. */
export function AnswerComposer({
  value,
  onChange,
  onSubmit,
  maxChars,
  busy,
  transcribed,
}: {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  maxChars: number
  busy: boolean
  transcribed: boolean
}) {
  const missing = wordsNeeded(value)
  const nearLimit = value.length > maxChars * 0.9
  return (
    <form
      className="grid grid-cols-1 gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      <label htmlFor="answer" className="text-micro text-muted font-mono uppercase">
        {transcribed ? 'Your transcript, edit anything it misheard' : 'Your answer'}
      </label>
      <Textarea
        id="answer"
        ref={focusWithoutScrolling}
        value={value}
        maxLength={maxChars}
        placeholder="Answer as you would out loud. Be specific; quotes from your answer back every level."
        aria-describedby="answer-count answer-hint"
        className="min-h-48 resize-y"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
            event.preventDefault()
            onSubmit()
          }
        }}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex flex-wrap items-baseline gap-x-3">
          <span
            id="answer-count"
            className={
              nearLimit ? 'text-small text-fg font-mono' : 'text-small text-muted font-mono'
            }
          >
            {count.format(value.length)} / {count.format(maxChars)}
          </span>
          <span id="answer-hint" className="text-small text-muted">
            {missing > 0 && `${missing} more ${missing === 1 ? 'word' : 'words'} to get feedback`}
          </span>
        </span>
        <Button type="submit" disabled={missing > 0 || busy}>
          {busy ? 'Sending…' : 'Get feedback'}
          <span className="hidden items-center gap-0.5 sm:inline-flex" aria-hidden>
            <Kbd className="bg-accent-fg/15 text-accent-fg border-transparent">⌘</Kbd>
            <Kbd className="bg-accent-fg/15 text-accent-fg border-transparent">↵</Kbd>
          </span>
        </Button>
      </div>
    </form>
  )
}
