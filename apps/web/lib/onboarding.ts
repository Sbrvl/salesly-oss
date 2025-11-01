import { z } from 'zod'
import { productAreas, type CallStage, type ProductArea } from './scenarios'
import { normaliseProfileText, profileTextError } from './schemas'

export const onboardingSteps = ['area', 'role', 'product', 'goal'] as const
export type OnboardingStep = (typeof onboardingSteps)[number]

export const weeklyGoals = [2, 3, 5] as const

export type OnboardingAnswers = {
  area: ProductArea | null
  role: string
  productName: string
  productSummary: string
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
  answers: { area: null, role: '', productName: '', productSummary: '', goal: 3 },
}

export const lastStepIndex = onboardingSteps.length - 1

/** Whether an answer passes the same schema the server and settings use. */
const fits = (field: Parameters<typeof profileTextError>[0], value: string) =>
  profileTextError(field, value) === null

/** Whether the current step has what it needs; every step is required. */
export function canContinue({ index, answers }: OnboardingState): boolean {
  const step = onboardingSteps[index]
  if (step === 'area') return answers.area !== null
  if (step === 'role') return fits('role', answers.role)
  if (step === 'product') {
    return (
      fits('productName', answers.productName) && fits('productSummary', answers.productSummary)
    )
  }
  return true
}

export function onboardingReducer(state: OnboardingState, event: OnboardingEvent): OnboardingState {
  switch (event.type) {
    case 'answer':
      return { ...state, answers: { ...state.answers, ...event.patch } }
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
    area: z.enum(productAreas).nullable(),
    role: z.string().max(120),
    productName: z.string().max(120),
    productSummary: z.string().max(400),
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

export const roleChips = ['SDR/BDR', 'Account executive', 'Sales engineer', 'Founder']

/** Role chips that contain every word typed so far; none once the text matches a chip. */
export function filterChips(query: string, limit = 4): string[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (roleChips.some((chip) => chip.toLowerCase() === query.trim().toLowerCase())) return []
  return roleChips
    .filter((chip) => words.every((word) => chip.toLowerCase().includes(word)))
    .slice(0, limit)
}

/** The step that asks for a profile field, so a server-side error can send the user back to it. */
export const stepOfField: Record<string, number> = {
  product_area: onboardingSteps.indexOf('area'),
  role_title: onboardingSteps.indexOf('role'),
  product_name: onboardingSteps.indexOf('product'),
  product_summary: onboardingSteps.indexOf('product'),
  weekly_goal: onboardingSteps.indexOf('goal'),
}

/** The answer a number key picks on the current step: an option, a goal or a role chip. */
export function answerForKey(
  step: OnboardingStep,
  key: string,
  answers: OnboardingAnswers,
): Partial<OnboardingAnswers> | null {
  const n = /^[1-9]$/.test(key) ? Number(key) - 1 : -1
  if (n < 0) return null
  if (step === 'area') return productAreas[n] ? { area: productAreas[n] } : null
  if (step === 'goal') return weeklyGoals[n] ? { goal: weeklyGoals[n] } : null
  const chip = step === 'role' ? filterChips(answers.role)[n] : undefined
  return chip ? { role: chip } : null
}

/** The short, warm line shown under an answer once it is given. */
export function replyFor(step: OnboardingStep, answers: OnboardingAnswers): string | null {
  switch (step) {
    case 'area':
      return answers.area ? areaReplies[answers.area] : null
    case 'role':
      return fits('role', answers.role)
        ? 'Thanks. You will get the moments that role meets most.'
        : null
    case 'product':
      return canContinue({ index: onboardingSteps.indexOf('product'), answers })
        ? `Good. Buyers will ask about ${normaliseProfileText(answers.productName, 'productName')} by name.`
        : null
    case 'goal':
      return `${answers.goal} sessions is about ${answers.goal * 5} minutes a week. Enough to see a trend.`
  }
}

const areaReplies: Record<ProductArea, string> = {
  saas: 'Good. Your first call is with a buyer who already has a tool for that.',
  ai: 'Good. Your first call is with a buyer who has heard every AI pitch this year.',
  data: 'Good. Your first call is with a buyer who wants to know where the data comes from.',
  security: 'Good. Your first call is with a buyer who trusts no vendor by default.',
  devtools: 'Good. Your first call is with an engineer who would rather build it.',
  cloud: 'Good. Your first call is with a buyer locked into a big provider.',
}

export type ScenarioCandidate = {
  slug: string
  product_area: string | null
  call_stage: string | null
  difficulty: number
  title: string
  topic: string
  skill: string
}

/** Where a first rep should land: the start of a call, or the brush-off every rep hears. */
const firstRepStages: (string | null)[] = ['opener', 'objection'] satisfies CallStage[]

const words = (text: string) => new Set(text.toLowerCase().match(/[a-z]{4,}/g) ?? [])

/**
 * The first rep: the easiest scenario in the chosen product area, preferring an opener or an
 * objection, then one whose title, topic or skill shares words with the role and product summary; ties go
 * to the alphabetically first title. Callers pass active scenarios only.
 */
export function pickFirstScenario(
  scenarios: ScenarioCandidate[],
  answers: Pick<OnboardingAnswers, 'role' | 'productSummary'> & { area: ProductArea },
): ScenarioCandidate | null {
  const pool = scenarios.filter((s) => s.product_area === answers.area)
  if (pool.length === 0) return null
  const easiest = Math.min(...pool.map((s) => s.difficulty))
  const profile = words(`${answers.role} ${answers.productSummary}`)
  const overlap = (s: ScenarioCandidate) =>
    [...words(`${s.title} ${s.topic} ${s.skill}`)].filter((w) => profile.has(w)).length
  return pool
    .filter((s) => s.difficulty === easiest)
    .map((s) => ({ s, stage: firstRepStages.includes(s.call_stage) ? 1 : 0, overlap: overlap(s) }))
    .sort(
      (a, b) => b.stage - a.stage || b.overlap - a.overlap || a.s.title.localeCompare(b.s.title),
    )[0]!.s
}
