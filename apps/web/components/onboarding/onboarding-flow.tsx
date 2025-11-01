'use client'

import { ArrowLeftIcon } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useEffectEvent, useReducer, useRef, useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Pip } from '@/components/pip'
import { Turnstile, turnstileUnavailable } from '@/components/turnstile'
import { completeOnboarding } from '@/lib/actions/onboarding'
import { ensureGuestSession } from '@/lib/auth-flows'
import { publicEnv } from '@/lib/env'
import {
  advancesOnEnter,
  answerForKey,
  canContinue,
  initialOnboarding,
  lastStepIndex,
  onboardingReducer,
  onboardingSteps,
  progressPercent,
  replyFor,
  restoreOnboarding,
} from '@/lib/onboarding'
import { createClient } from '@/lib/supabase/client'
import { AreaStep, GoalStep, ProductStep, RoleStep, stepCopy } from './onboarding-steps'
import { ProgressBar } from './progress-bar'

const bodies = { area: AreaStep, role: RoleStep, product: ProductStep, goal: GoalStep }

/** sessionStorage key for the answers so far, so a refresh resumes instead of starting over. */
const draftKey = 'salesly:onboarding'
const captchaSiteKey = publicEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY

/** The step from ?step= (1-based in the URL), or null when it is missing or malformed. */
function stepFromUrl(): number | null {
  const step = Number(new URLSearchParams(window.location.search).get('step'))
  return Number.isInteger(step) && step >= 1 ? step - 1 : null
}

const stepUrl = (index: number) => `?step=${index + 1}`

export function OnboardingFlow({ signedIn }: { signedIn: boolean }) {
  const [state, dispatch] = useReducer(onboardingReducer, initialOnboarding)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const [captchaKey, setCaptchaKey] = useState(0)
  const [hasSession, setHasSession] = useState(signedIn)
  // History entries this page pushed, so the Back button only pops steps it added.
  const pushed = useRef(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const body = useRef<HTMLDivElement>(null)

  const step = onboardingSteps[state.index]!
  const { answers } = state
  const copy = stepCopy[step]
  const reply = replyFor(step, answers)
  const needsCaptcha = Boolean(captchaSiteKey) && !hasSession
  const ready =
    canContinue(state) && !(state.index === lastStepIndex && needsCaptcha && !captchaToken)
  const Body = bodies[step]

  // sessionStorage only exists in the browser, so the draft is read after hydration.
  useEffect(() => {
    const draft = restoreOnboarding(sessionStorage.getItem(draftKey))
    const index = onboardingReducer(draft, {
      type: 'goto',
      index: stepFromUrl() ?? draft.index,
    }).index
    dispatch({ type: 'restore', state: { ...draft, index } })
    window.history.replaceState(null, '', stepUrl(index))
  }, [])

  // Until the draft is restored the state is still the initial object, which must not overwrite it.
  useEffect(() => {
    if (state !== initialOnboarding) sessionStorage.setItem(draftKey, JSON.stringify(state))
  }, [state])

  // Browser and swipe Back move one step, because each step has its own history entry.
  const onPopState = useEffectEvent(() => {
    const index = stepFromUrl() ?? 0
    pushed.current = Math.max(0, pushed.current + (index < state.index ? -1 : 1))
    dispatch({ type: 'goto', index })
  })
  useEffect(() => {
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  function finish() {
    setError(null)
    const form = new FormData()
    form.set('product_area', answers.area ?? '')
    form.set('role_title', answers.role)
    form.set('product_name', answers.productName)
    form.set('product_summary', answers.productSummary)
    form.set('weekly_goal', String(answers.goal))
    startTransition(async () => {
      if (!hasSession) {
        const { error: signInError } = await ensureGuestSession(createClient().auth, captchaToken)
        if (signInError) {
          setCaptchaToken(null)
          setCaptchaKey((key) => key + 1)
          setError('Guest sessions are unavailable right now. Try again in a minute.')
          return
        }
        setHasSession(true)
      }
      sessionStorage.removeItem(draftKey)
      const result = await completeOnboarding(form)
      if (result?.error) {
        sessionStorage.setItem(draftKey, JSON.stringify(state))
        setError(result.error)
        if (result.step !== undefined) {
          dispatch({ type: 'goto', index: result.step })
          window.history.replaceState(null, '', stepUrl(result.step))
        }
      }
    })
  }

  function advance() {
    if (!ready || pending) return
    if (state.index === lastStepIndex) return finish()
    dispatch({ type: 'next' })
    window.history.pushState(null, '', stepUrl(state.index + 1))
    pushed.current += 1
  }

  function back() {
    if (pushed.current > 0) return window.history.back()
    dispatch({ type: 'back' })
    window.history.replaceState(null, '', stepUrl(state.index - 1))
  }

  // Focus follows the step: a text field focuses itself, otherwise the heading takes focus. Either
  // way the heading is announced once, so the step counter is not a live region.
  useEffect(() => {
    if (!body.current?.querySelector('input:not([type=radio]), textarea')) heading.current?.focus()
  }, [state.index])

  function onKeyDown(event: KeyboardEvent) {
    const target = event.target as HTMLElement
    const typing = target.matches('input:not([type=radio]), textarea')
    if (event.key === 'Enter') {
      if (!advancesOnEnter(event) || target.matches('button, a')) return
      event.preventDefault()
      advance()
      return
    }
    if (typing || event.metaKey || event.ctrlKey || event.altKey) return
    const patch = answerForKey(step, event.key, answers)
    if (patch) dispatch({ type: 'answer', patch })
  }

  // Listens on the document so keys work wherever focus is, including on the page itself.
  const onDocumentKeyDown = useEffectEvent(onKeyDown)
  useEffect(() => {
    document.addEventListener('keydown', onDocumentKeyDown)
    return () => document.removeEventListener('keydown', onDocumentKeyDown)
  }, [])

  return (
    <div className="bg-bg flex min-h-dvh flex-col">
      <header className="mx-auto flex h-16 w-full max-w-xl items-center gap-4 px-6">
        {state.index === 0 ? (
          <Button asChild variant="ghost" size="sm">
            <Link href="/">
              <ArrowLeftIcon aria-hidden /> Back
            </Link>
          </Button>
        ) : (
          <Button variant="ghost" size="sm" onClick={back}>
            <ArrowLeftIcon aria-hidden /> Back
          </Button>
        )}
        <ProgressBar value={progressPercent(state.index)} />
        <p className="text-small text-muted shrink-0 tabular-nums">
          Step {state.index + 1} of {onboardingSteps.length}
        </p>
      </header>
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-6 pt-8 pb-12 sm:justify-center sm:pb-24">
        <div
          key={step}
          ref={body}
          className="animate-in fade-in slide-in-from-bottom-1 grid gap-8 duration-200 ease-out"
        >
          <div className="grid gap-2">
            <h1
              id="onboarding-title"
              ref={heading}
              tabIndex={-1}
              className="text-h1 text-fg outline-none"
            >
              {copy.title}
            </h1>
            <p className="text-body text-muted">{copy.hint}</p>
          </div>
          <Body answers={answers} onAnswer={(patch) => dispatch({ type: 'answer', patch })} />
        </div>
        <div className="mt-6 flex min-h-12 items-center gap-3">
          {/* Pip speaks only when it has something to say; it thinks while the account is set up. */}
          {(reply || pending) && (
            <Pip
              key={reply ?? 'waiting'}
              state={pending ? 'thinking' : 'cheering'}
              className="size-11"
            />
          )}
          <p aria-live="polite" className="text-body text-fg">
            {reply && (
              <span
                key={reply}
                className="animate-in fade-in slide-in-from-bottom-1 block duration-200 ease-out"
              >
                {reply}
              </span>
            )}
          </p>
        </div>
        {needsCaptcha && state.index === lastStepIndex && captchaSiteKey && (
          <div className="mt-6">
            <Turnstile
              key={captchaKey}
              siteKey={captchaSiteKey}
              onToken={setCaptchaToken}
              onError={() => setError(turnstileUnavailable)}
            />
          </div>
        )}
        <div className="mt-auto flex flex-col-reverse items-stretch gap-4 pt-10 sm:mt-0 sm:flex-row sm:items-center sm:justify-between">
          <p role="alert" className="text-small text-danger">
            {error}
          </p>
          <Button
            size="lg"
            onClick={advance}
            disabled={!ready || pending}
            className="gap-3 shadow-[0_3px_0_var(--accent-edge)] hover:translate-y-0 active:translate-y-[3px] active:shadow-none disabled:shadow-none"
          >
            {pending
              ? 'Setting up…'
              : state.index === lastStepIndex
                ? 'Start my first rep'
                : 'Continue'}
            <Kbd className="border-accent-fg/30 bg-accent-fg/10 text-accent-fg hidden sm:inline-flex pointer-coarse:hidden">
              Enter
            </Kbd>
          </Button>
        </div>
      </main>
    </div>
  )
}
