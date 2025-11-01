'use client'

import { KeyboardIcon, MicIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export type AnswerMode = 'text' | 'voice'

const options = [
  { value: 'voice', label: 'Speak', icon: MicIcon },
  { value: 'text', label: 'Type', icon: KeyboardIcon },
] as const

/**
 * Voice or text. Voice comes first and is the default because the moment is a phone call; it is
 * hidden, with the reason, when the coach has no speech-to-text.
 */
export function ModeSwitch({
  mode,
  onChange,
  voiceEnabled,
}: {
  mode: AnswerMode
  onChange: (mode: AnswerMode) => void
  voiceEnabled: boolean
}) {
  if (!voiceEnabled) {
    return (
      <p className="text-small text-muted">
        Voice answers are off on this server, so type what you would say on the call.
      </p>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div
        role="group"
        aria-label="Answer by"
        className="bg-sunken inline-flex w-fit gap-0.5 rounded-md p-0.5"
      >
        {options.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            aria-pressed={mode === value}
            onClick={() => onChange(value)}
            className={cn(
              'text-small text-muted inline-flex h-7 items-center gap-1.5 rounded-sm px-3 transition-colors duration-120',
              mode === value ? 'bg-surface text-fg shadow-raised' : 'hover:text-fg',
            )}
          >
            <Icon className="size-3.5" aria-hidden />
            {label}
          </button>
        ))}
      </div>
      <p className="text-small text-muted">
        {mode === 'voice'
          ? 'Recommended. Say it like you would on the call.'
          : 'Type what you would say, word for word.'}
      </p>
    </div>
  )
}
