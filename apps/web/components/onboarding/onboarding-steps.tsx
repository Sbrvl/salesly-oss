'use client'

import { useEffect, useState } from 'react'
import { Input } from '@/components/ui/input'
import { Kbd } from '@/components/ui/kbd'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { filterChips, weeklyGoals, type OnboardingAnswers } from '@/lib/onboarding'
import {
  profileTextLength,
  profileLimits,
  profileTextError,
  type ProfileTextField,
} from '@/lib/schemas'
import {
  productAreaDetails,
  productAreaLabels,
  productAreas,
  type ProductArea,
} from '@/lib/scenarios'
import { ChoiceCards, type Choice } from './choice-cards'

type StepProps = {
  answers: OnboardingAnswers
  onAnswer: (patch: Partial<OnboardingAnswers>) => void
}

const areaChoices: Choice<ProductArea>[] = productAreas.map((area) => ({
  value: area,
  label: productAreaLabels[area],
  detail: productAreaDetails[area],
}))

const productExamples: Record<ProductArea, { name: string; summary: string }> = {
  saas: {
    name: 'Ledgerly Payroll',
    summary: 'Payroll for 50 to 500-person companies, per employee.',
  },
  ai: { name: 'Northwind Vector DB', summary: 'A vector database for AI search, billed by usage.' },
  data: { name: 'Fieldline Data', summary: 'Company and contact data synced to your warehouse.' },
  security: { name: 'Gatekeep ID', summary: 'Identity threat detection for mid-market IT teams.' },
  devtools: { name: 'Tracewell', summary: 'Observability for Kubernetes teams, priced by data.' },
  cloud: { name: 'Coldfront GPU', summary: 'On-demand GPU clusters for training, by the hour.' },
}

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

export function AreaStep({ answers, onAnswer }: StepProps) {
  return (
    <ChoiceCards
      name="product_area"
      legend="What you sell"
      choices={areaChoices}
      value={answers.area}
      onChange={(area) => onAnswer({ area })}
    />
  )
}

export function RoleStep({ answers, onAnswer }: StepProps) {
  const chips = filterChips(answers.role)
  return (
    <div className="grid gap-4">
      <Input
        id="role"
        name="role"
        autoFocus
        autoComplete="organization-title"
        maxLength={profileLimits.role.max}
        value={answers.role}
        onChange={(event) => onAnswer({ role: event.target.value })}
        placeholder="e.g. Account executive"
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

/** Characters counted as the server counts them, or the server's own message once something is typed. */
/** Characters left below which the counter speaks up. */
const NEAR_LIMIT = 10

/** `value` once it has stopped changing for `ms`. */
function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return settled
}

/**
 * The visible count is description text, not a live region, so typing is not read out key by
 * key. A separate polite region speaks, after a pause, only a problem or the last few characters.
 */
function Counter({ id, field, value }: { id: string; field: ProfileTextField; value: string }) {
  const length = profileTextLength(value, field)
  const { min, max } = profileLimits[field]
  const problem = value.trim() ? profileTextError(field, value) : null
  const left = max - length
  const spoken = useSettled(
    problem ??
      (left <= NEAR_LIMIT ? `${left} ${left === 1 ? 'character' : 'characters'} left` : ''),
    600,
  )
  return (
    <>
      <p id={id} className="text-small text-muted tabular-nums">
        {problem ?? (length < min ? `At least ${min} characters` : `${length} of ${max}`)}
      </p>
      <p aria-live="polite" className="sr-only">
        {spoken}
      </p>
    </>
  )
}

export function ProductStep({ answers, onAnswer }: StepProps) {
  const example = productExamples[answers.area ?? 'saas']
  const { productName: name, productSummary: summary } = profileLimits
  return (
    <div className="grid gap-5">
      <div className="grid gap-2">
        <Label htmlFor="product-name">Product name</Label>
        <Input
          id="product-name"
          name="product_name"
          autoFocus
          autoComplete="off"
          maxLength={name.max}
          value={answers.productName}
          onChange={(event) => onAnswer({ productName: event.target.value })}
          placeholder={`e.g. ${example.name}`}
          className="h-11"
          aria-describedby="product-name-count"
        />
        <Counter id="product-name-count" field="productName" value={answers.productName} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="product-summary">What it does, and for whom</Label>
        <Textarea
          id="product-summary"
          name="product_summary"
          maxLength={summary.max}
          value={answers.productSummary}
          onChange={(event) => onAnswer({ productSummary: event.target.value })}
          placeholder={example.summary}
          aria-describedby="product-summary-count"
        />
        <Counter id="product-summary-count" field="productSummary" value={answers.productSummary} />
      </div>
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
  area: { title: 'What do you sell?', hint: 'Pick the closest. You can change it in settings.' },
  role: { title: 'Your role, in one line', hint: 'Pick a suggestion or write your own.' },
  product: {
    title: 'Name the product you sell',
    hint: 'Buyers will ask about it by name, so the calls sound like yours.',
  },
  goal: {
    title: 'How often do you want to practise?',
    hint: 'Each rep takes about five minutes.',
  },
}
