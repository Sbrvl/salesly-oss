'use client'

import { Input } from '@/components/ui/input'
import { Kbd } from '@/components/ui/kbd'
import { Textarea } from '@/components/ui/textarea'
import { filterChips, weeklyGoals, type OnboardingAnswers } from '@/lib/onboarding'
import type { PracticeKind } from '@/lib/scenarios'
import { ChoiceCards, type Choice } from './choice-cards'

type StepProps = {
  answers: OnboardingAnswers
  onAnswer: (patch: Partial<OnboardingAnswers>) => void
}

const focusChoices: Choice<PracticeKind>[] = [
  { value: 'sales', label: 'Sales conversations', detail: 'Objections, discovery and closing' },
  { value: 'interview', label: 'Job interviews', detail: 'Behavioural and role questions' },
]

const goalDetails: Record<number, string> = {
  2: 'A light start, about 10 minutes',
  3: 'Steady, about 15 minutes',
  5: 'Serious prep, about 25 minutes',
}

export const goalChoices: Choice<(typeof weeklyGoals)[number]>[] = weeklyGoals.map((goal) => ({
  value: goal,
  label: `${goal} a week`,
  detail: goalDetails[goal]!,
}))

export function FocusStep({ answers, onAnswer }: StepProps) {
  return (
    <ChoiceCards
      name="focus"
      legend="What you are practising"
      choices={focusChoices}
      value={answers.focus}
      onChange={(focus) => onAnswer({ focus })}
    />
  )
}

export function RoleStep({ answers, onAnswer }: StepProps) {
  const chips = filterChips(answers.focus ?? 'sales', answers.role)
  return (
    <div className="grid gap-4">
      <Input
        id="role"
        name="role"
        autoFocus
        autoComplete="organization-title"
        maxLength={120}
        value={answers.role}
        onChange={(event) => onAnswer({ role: event.target.value })}
        placeholder={
          answers.focus === 'interview' ? 'e.g. Product manager' : 'e.g. Account executive'
        }
        className="h-11"
        aria-labelledby="onboarding-title"
        aria-describedby="role-chips-hint"
      />
      <p id="role-chips-hint" className="sr-only">
        Suggestions follow. Press a number key outside the field to pick one.
      </p>
      {chips.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Suggestions">
          {chips.map((chip, index) => (
            <li key={chip}>
              <button
                type="button"
                onClick={() => {
                  onAnswer({ role: chip })
                  // The chip disappears once picked, so hand focus back to the field.
                  document.getElementById('role')?.focus()
                }}
                className="border-border bg-surface text-small text-fg hover:border-input inline-flex h-8 items-center gap-2 rounded-full border pr-3 pl-1.5 transition-colors duration-120"
              >
                <Kbd className="rounded-full pointer-coarse:hidden">{index + 1}</Kbd>
                {chip}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function ContextStep({ answers, onAnswer }: StepProps) {
  const sales = answers.focus !== 'interview'
  return (
    <div className="grid gap-2">
      <Textarea
        id="context"
        name="context"
        autoFocus
        maxLength={1000}
        value={answers.context}
        onChange={(event) => onAnswer({ context: event.target.value })}
        placeholder={
          sales
            ? 'A scheduling tool for dental clinics, about $400 a month per location.'
            : 'Senior PM at a fintech. The loop has product sense and execution rounds.'
        }
        aria-labelledby="onboarding-title"
        aria-describedby="context-hint"
      />
      <p id="context-hint" className="text-small text-muted">
        Shift and Enter adds a line.
      </p>
    </div>
  )
}

export function GoalStep({ answers, onAnswer }: StepProps) {
  return (
    <ChoiceCards
      name="weekly_goal"
      legend="Sessions a week"
      choices={goalChoices}
      value={answers.goal}
      onChange={(goal) => onAnswer({ goal })}
      columns={3}
    />
  )
}

export const stepCopy = {
  focus: () => ({ title: 'What are you practising?', hint: 'You can switch any time.' }),
  role: () => ({ title: 'Your role, in one line', hint: 'Pick a suggestion or write your own.' }),
  context: (focus: PracticeKind | null) => ({
    title: focus === 'interview' ? 'Which role are you going for?' : 'What do you sell?',
    hint: 'Optional. One or two sentences is plenty.',
  }),
  goal: () => ({
    title: 'How often do you want to practise?',
    hint: 'Each session takes about five minutes.',
  }),
}
