import { z } from 'zod'
import type { PracticeKind } from './scenarios'

export const onboardingSteps = ['focus', 'role', 'context', 'goal'] as const
export type OnboardingStep = (typeof onboardingSteps)[number]

export const weeklyGoals = [2, 3, 5] as const

export type OnboardingAnswers = {
  focus: PracticeKind | null
  role: string
  context: string
  goal: (typeof weeklyGoals)[number]
}

export type OnboardingState = { index: number; answers: OnboardingAnswers }

export type OnboardingEvent =
  | { type: 'answer'; patch: Partial<OnboardingAnswers> }
  | { type: 'next' }
  | { type: 'back' }
  | { type: 'goto'; index: number }
  | { type: 'restore'; state: OnboardingState }

export const initialOnboarding: OnboardingState = {
  index: 0,
  answers: { focus: null, role: '', context: '', goal: 3 },
}

export const lastStepIndex = onboardingSteps.length - 1

/** Whether the current step has what it needs; context is the only optional answer. */
export function canContinue({ index, answers }: OnboardingState): boolean {
  const step = onboardingSteps[index]
  if (step === 'focus') return answers.focus !== null
  if (step === 'role') return answers.role.trim().length >= 2
  return true
}

export function onboardingReducer(state: OnboardingState, event: OnboardingEvent): OnboardingState {
  switch (event.type) {
    case 'answer': {
      const answers = { ...state.answers, ...event.patch }
      // A new focus makes the old role suggestion wrong, so start that answer again.
      if (event.patch.focus && event.patch.focus !== state.answers.focus) answers.role = ''
      return { ...state, answers }
    }
    case 'next':
      if (!canContinue(state) || state.index === lastStepIndex) return state
      return { ...state, index: state.index + 1 }
    case 'back':
      return { ...state, index: Math.max(0, state.index - 1) }
    case 'goto':
      return { ...state, index: reachable(state.answers, event.index) }
    case 'restore':
      return event.state
  }
}

/** The step closest to `index` that every earlier answer allows, so a URL or a draft cannot skip one. */
function reachable(answers: OnboardingAnswers, index: number): number {
  let reached = 0
  while (reached < Math.min(index, lastStepIndex) && canContinue({ index: reached, answers }))
    reached++
  return reached
}

const draftSchema = z.object({
  index: z.number().int(),
  answers: z.object({
    focus: z.enum(['sales', 'interview']).nullable(),
    role: z.string().max(120),
    context: z.string().max(1000),
    goal: z.union(weeklyGoals.map((goal) => z.literal(goal))),
  }),
})

/** Reads a draft saved in sessionStorage; anything malformed starts onboarding afresh. */
export function restoreOnboarding(raw: string | null): OnboardingState {
  try {
    const draft = draftSchema.parse(JSON.parse(raw ?? ''))
    return { answers: draft.answers, index: reachable(draft.answers, draft.index) }
  } catch {
    return initialOnboarding
  }
}

type EnterKey = Pick<KeyboardEvent, 'key' | 'shiftKey' | 'isComposing' | 'repeat' | 'keyCode'>

/**
 * Whether a key press moves to the next step. Enter that commits an IME composition (keyCode 229
 * is Safari's version) or auto-repeats from a held key must not skip a step.
 */
export function advancesOnEnter(event: EnterKey): boolean {
  return (
    event.key === 'Enter' &&
    !event.shiftKey &&
    !event.isComposing &&
    event.keyCode !== 229 &&
    !event.repeat
  )
}

/** Progress shown in the top bar: a step counts once it is answered and left behind. */
export function progressPercent(index: number): number {
  return Math.round(((index + 1) / (onboardingSteps.length + 1)) * 100)
}

export const roleChips: Record<PracticeKind, string[]> = {
  sales: ['SDR', 'Account executive', 'Founder', 'Student'],
  interview: ['Software engineer', 'Product manager', 'Designer', 'Analyst'],
}

/** Chips for the focus that contain every word typed so far; none once the text matches a chip. */
export function filterChips(focus: PracticeKind, query: string, limit = 4): string[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const chips = roleChips[focus]
  if (chips.some((chip) => chip.toLowerCase() === query.trim().toLowerCase())) return []
  return chips
    .filter((chip) => words.every((word) => chip.toLowerCase().includes(word)))
    .slice(0, limit)
}

const focusOrder: PracticeKind[] = ['sales', 'interview']

/** The answer a number key picks on the current step: an option, a goal or a role chip. */
export function answerForKey(
  step: OnboardingStep,
  key: string,
  answers: OnboardingAnswers,
): Partial<OnboardingAnswers> | null {
  const n = /^[1-9]$/.test(key) ? Number(key) - 1 : -1
  if (n < 0) return null
  if (step === 'focus') return focusOrder[n] ? { focus: focusOrder[n] } : null
  if (step === 'goal') return weeklyGoals[n] ? { goal: weeklyGoals[n] } : null
  const chip = step === 'role' ? filterChips(answers.focus ?? 'sales', answers.role)[n] : undefined
  return chip ? { role: chip } : null
}

/** The short, warm line shown under an answer once it is given. */
export function replyFor(step: OnboardingStep, answers: OnboardingAnswers): string | null {
  switch (step) {
    case 'focus':
      if (!answers.focus) return null
      return answers.focus === 'sales'
        ? 'Good. You will start with objections buyers raise every week.'
        : 'Good. You will start with questions that come up in most interview loops.'
    case 'role':
      return answers.role.trim().length >= 2
        ? 'Thanks. Feedback will speak to that role, not a generic one.'
        : null
    case 'context':
      return answers.context.trim()
        ? 'Useful. The coach will use it to judge whether your answer fits.'
        : 'Optional. You can add it later in settings.'
    case 'goal':
      return `${answers.goal} sessions is about ${answers.goal * 5} minutes a week. Enough to see a trend.`
  }
}

export type ScenarioCandidate = {
  slug: string
  kind: PracticeKind
  difficulty: number
  title: string
  topic: string
  skill: string
}

const words = (text: string) => new Set(text.toLowerCase().match(/[a-z]{4,}/g) ?? [])

/**
 * The first scenario: the easiest of the chosen kind, preferring one whose title, topic or skill
 * shares words with the role and context; ties go to the alphabetically first title.
 */
export function pickFirstScenario(
  scenarios: ScenarioCandidate[],
  answers: Pick<OnboardingAnswers, 'role' | 'context'> & { focus: PracticeKind },
): ScenarioCandidate | null {
  const pool = scenarios.filter((s) => s.kind === answers.focus)
  if (pool.length === 0) return null
  const easiest = Math.min(...pool.map((s) => s.difficulty))
  const profile = words(`${answers.role} ${answers.context}`)
  const overlap = (s: ScenarioCandidate) =>
    [...words(`${s.title} ${s.topic} ${s.skill}`)].filter((w) => profile.has(w)).length
  return pool
    .filter((s) => s.difficulty === easiest)
    .map((s) => ({ s, score: overlap(s) }))
    .sort((a, b) => b.score - a.score || a.s.title.localeCompare(b.s.title))[0]!.s
}
