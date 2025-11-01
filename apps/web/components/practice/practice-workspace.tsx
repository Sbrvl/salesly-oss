'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { FeedbackBody, type ParentSnapshot } from '@/components/feedback/feedback-body'
import { HighlightProvider } from '@/components/feedback/highlight-context'
import { SaveProgressCard, saveProgressLaterKey } from '@/components/save-progress-card'
import { StageStatus } from '@/components/feedback/stage-status'
import { useAttemptStream } from '@/hooks/use-attempt-stream'
import { useDraft } from '@/hooks/use-draft'
import type { Draft } from '@/lib/drafts'
import type { EvaluationView } from '@/lib/feedback/events'
import { attemptError } from '@/lib/feedback/errors'
import {
  feedbackFromEvaluation,
  initialFeedback,
  type RubricCriterion,
} from '@/lib/feedback/reducer'
import { pollDelayMs } from '@/lib/pending'
import { answerForCoach, wordsNeeded, type AttemptRequest } from '@/lib/schemas'
import { cn } from '@/lib/utils'
import type { SpeechMetrics } from '@/lib/speech'
import { AnswerComposer } from './answer-composer'
import { AttemptErrorNotice } from './attempt-error'
import { GradingPreview } from './grading-preview'
import { ModeSwitch, type AnswerMode } from './mode-switch'
import { FollowUpPrompt, ScenarioHeader, type WorkspaceScenario } from './scenario-header'
import { SubmittedAnswer } from './submitted-answer'
import { VoiceRecorder } from './voice-recorder'

export function PracticeWorkspace({
  scenario,
  criteria,
  voiceEnabled,
  maxChars,
  isGuest,
  restored,
  resumed,
  interrupted,
  round,
}: {
  scenario: WorkspaceScenario
  criteria: RubricCriterion[]
  restored?: Draft
  voiceEnabled: boolean
  maxChars: number
  isGuest: boolean
  /** An answer still grading when the page loaded: its feedback is replayed, never asked again. */
  resumed?: {
    attemptId: string
    request: AttemptRequest
    evaluation?: EvaluationView
    /** After this the coach counts the attempt as failed, so polling stops. */
    expiresAt?: string
  }
  /** The answer in `restored` was cut off before grading: say so, and offer to send it again. */
  interrupted?: boolean
  /** In a round each moment is graded once, so retries give way to the next moment. */
  round?: { id: string; next: React.ReactNode }
}) {
  const pathname = usePathname()
  const router = useRouter()
  const { state, submit, resume, interrupt, reset } = useAttemptStream(
    resumed?.evaluation
      ? feedbackFromEvaluation(resumed.evaluation)
      : interrupted
        ? { ...initialFeedback, phase: 'failed', error: attemptError('interrupted') }
        : initialFeedback,
  )
  const { draft, update, clear } = useDraft(scenario.id, restored)
  const defaultMode: AnswerMode = voiceEnabled ? 'voice' : 'text'
  const [mode, setMode] = useState<AnswerMode>(defaultMode)
  const [speech, setSpeech] = useState<SpeechMetrics | null>(null)
  const [submitted, setSubmitted] = useState<AttemptRequest | null>(resumed?.request ?? null)
  const [parent, setParent] = useState<ParentSnapshot | null>(null)
  const answerHeading = useRef<HTMLHeadingElement>(null)
  const answerColumn = useRef<HTMLElement>(null)
  const stickyFits = useFitsScrollport(answerColumn)

  const { phase } = state
  const showSaveProgress = useSaveProgressPrompt(isGuest && phase === 'evaluated')
  // A resumed answer holds the moment from the first render, before its replay connects.
  const composing = (phase === 'idle' && !resumed) || phase === 'failed'
  const prompt = composing ? draft.prompt : submitted?.prompt

  // The answer is in the draft now; drop ?retry so a reload does not overwrite later edits.
  useEffect(() => {
    if (restored) window.history.replaceState(null, '', pathname)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, after the restore
  }, [])

  useEffect(() => {
    if (resumed && !resumed.evaluation) void resume(resumed.attemptId)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on mount
  }, [])

  // The attempt's id goes in the URL (no navigation), so a reload can reconnect to its grading.
  useEffect(() => {
    if (round || !state.attemptId || phase !== 'streaming') return
    const url = `${pathname}?attempt=${state.attemptId}`
    if (window.location.pathname + window.location.search !== url) {
      window.history.replaceState(null, '', url)
    }
  }, [round, state.attemptId, phase, pathname])

  // Grading runs elsewhere (another server, or after a restart): the stored row will settle it.
  // Polls back off, and stop once the coach would count the attempt as failed.
  useEffect(() => {
    if (phase !== 'waiting') return
    const expiresAt = Date.parse(resumed?.expiresAt ?? '')
    let timer: ReturnType<typeof setTimeout>
    const poll = (round: number) => {
      timer = setTimeout(() => {
        if (Date.now() >= expiresAt) {
          interrupt()
          if (resumed) update({ answer: resumed.request.answer })
          return
        }
        router.refresh()
        poll(round + 1)
      }, pollDelayMs(round))
    }
    poll(0)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restarts only with the phase
  }, [phase])

  // A graded answer is safe in the database, so its draft can go, but only that draft: a retry
  // typed after it (and restored on a reload) is new work.
  useEffect(() => {
    if (phase === 'evaluated' && submitted && answerForCoach(draft.answer) === submitted.answer) {
      clear()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- on reaching evaluated only
  }, [phase])

  function send() {
    // Sent and shown as the same NFC text, so the coach's offsets index what is on screen.
    const answer = answerForCoach(draft.answer)
    if (wordsNeeded(answer) > 0 || !composing) return
    const body: AttemptRequest = {
      scenario_id: scenario.id,
      answer,
      ...(mode === 'voice' && speech ? { mode: 'voice', speech } : { mode: 'text' }),
      ...(draft.prompt ? { prompt: draft.prompt } : {}),
      ...(draft.parentAttemptId ? { parent_attempt_id: draft.parentAttemptId } : {}),
      ...(round ? { round_id: round.id } : {}),
    }
    setSubmitted(body)
    void submit(body)
    requestAnimationFrame(() => answerHeading.current?.focus())
  }

  function startRetry(question?: string) {
    if (!state.attemptId || !submitted) return
    setParent({
      attemptId: state.attemptId,
      answer: submitted.answer,
      score: state.score,
      criteria: state.criteria,
    })
    reset()
    // The graded attempt stays in History; the URL now holds the new answer being written.
    window.history.replaceState(null, '', pathname)
    setSubmitted(null)
    setSpeech(null)
    setMode(defaultMode)
    clear({ answer: '', prompt: question, parentAttemptId: state.attemptId })
    document.getElementById('main')?.scrollTo({ top: 0 })
  }

  return (
    <HighlightProvider>
      {/* While composing, the brief and the answer share the left column and what will be graded
          sits beside them from the top; once graded, the brief spans both columns. */}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2">
        <div className={cn('grid gap-8', composing ? 'lg:col-start-1' : 'lg:col-span-2')}>
          <ScenarioHeader
            scenario={scenario}
            compact={!composing || draft.answer.length > 0 || !!parent}
            inRound={Boolean(round)}
          />
          {prompt && <FollowUpPrompt question={prompt} />}
        </div>
        <section
          ref={answerColumn}
          aria-label="Your answer"
          // Sticky keeps quotes beside their criteria; only when it fits, or its end is unreachable.
          className={cn(
            'grid gap-4 lg:col-start-1',
            !composing && stickyFits && 'lg:sticky lg:top-6',
          )}
        >
          {composing ? (
            <>
              {state.error && (
                <AttemptErrorNotice error={state.error} onRetry={send} returnTo={pathname} />
              )}
              <ModeSwitch
                mode={mode}
                onChange={(next) => {
                  setMode(next)
                  setSpeech(null)
                }}
                voiceEnabled={voiceEnabled}
              />
              {mode === 'voice' && !speech ? (
                <VoiceRecorder
                  onTranscript={({ transcript, metrics }) => {
                    setSpeech(metrics)
                    update({ ...draft, answer: transcript })
                  }}
                />
              ) : (
                <AnswerComposer
                  value={draft.answer}
                  onChange={(answer) => update({ ...draft, answer })}
                  onSubmit={send}
                  maxChars={maxChars}
                  busy={false}
                  transcribed={mode === 'voice'}
                />
              )}
            </>
          ) : (
            submitted && (
              <SubmittedAnswer
                ref={answerHeading}
                answer={submitted.answer}
                state={state}
                onRetry={round ? undefined : () => startRetry()}
                next={round?.next}
              />
            )
          )}
          {showSaveProgress && <SaveProgressCard />}
        </section>
        <section
          aria-label="Feedback"
          className={cn(
            'grid grid-cols-1 gap-3',
            composing && 'lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1',
          )}
        >
          <StageStatus phase={phase} stage={state.stage} score={state.score} />
          {composing ? (
            <GradingPreview criteria={criteria.map(({ label }) => label)} />
          ) : (
            <FeedbackBody
              live
              state={state}
              rubric={criteria}
              answer={submitted?.answer ?? ''}
              scenarioId={scenario.id}
              speech={submitted?.speech}
              parent={parent}
              onAnswerFollowUp={round ? undefined : startRetry}
            />
          )}
        </section>
      </div>
    </HighlightProvider>
  )
}

/** Whether an element, plus the sticky offset, fits the app's scroll container (`#main`). */
function useFitsScrollport(ref: React.RefObject<HTMLElement | null>): boolean {
  const [fits, setFits] = useState(true)
  useEffect(() => {
    const element = ref.current
    const scroller = document.getElementById('main')
    if (!element || !scroller) return
    const check = () => setFits(element.offsetHeight + 48 <= scroller.clientHeight)
    const observer = new ResizeObserver(check)
    observer.observe(element)
    observer.observe(scroller)
    return () => observer.disconnect()
  }, [ref])
  return fits
}

/** Guests see "Save your progress" after a graded answer, unless they chose Later this session. */
function useSaveProgressPrompt(eligible: boolean): boolean {
  const [dismissed, setDismissed] = useState(true)
  useEffect(() => {
    if (!eligible) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage exists only after mount
    setDismissed(window.sessionStorage.getItem(saveProgressLaterKey) === '1')
  }, [eligible])
  return eligible && !dismissed
}
