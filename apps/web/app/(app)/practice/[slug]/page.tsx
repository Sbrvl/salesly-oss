import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { EmptyState } from '@/components/empty-state'
import { PracticeWorkspace } from '@/components/practice/practice-workspace'
import { Button } from '@/components/ui/button'
import { getAccessToken } from '@/lib/auth'
import { fetchCoachConfig } from '@/lib/coach'
import { getAttempt } from '@/lib/data/attempts'
import { requirePersonalised } from '@/lib/data/profile'
import { getScenario, toWorkspaceScenario } from '@/lib/data/scenarios'
import { isStalePending, pendingExpiresAt, pendingTimeoutMs } from '@/lib/pending'
import { MAX_ANSWER_CHARS, rubricCriteriaSchema } from '@/lib/schemas'

type Props = {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ retry?: string | string[]; attempt?: string | string[] }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const scenario = await getScenario((await params).slug)
  return { title: scenario?.title ?? 'Scenario' }
}

export default async function ScenarioPage({ params, searchParams }: Props) {
  const { auth } = await requirePersonalised()
  const { retry, attempt } = await searchParams
  const [scenario, config, retried, shown] = await Promise.all([
    getScenario((await params).slug),
    getAccessToken(auth).then(fetchCoachConfig),
    // The answer comes from the database under RLS, never from the URL.
    typeof retry === 'string' ? getAttempt(retry) : null,
    // ?attempt= is set when an answer is sent, so a reload finds its grading again.
    typeof attempt === 'string' ? getAttempt(attempt) : null,
  ])
  if (!scenario) notFound()
  if (scenario.archived_at) {
    return (
      <EmptyState
        mood="hmm"
        title="This scenario is retired"
        description="It belongs to the earlier library and takes no new answers. Your past attempts on it stay in your history."
        action={
          <Button asChild>
            <Link href="/practice">Browse active scenarios</Link>
          </Button>
        }
      />
    )
  }
  const own = shown?.scenario.id === scenario.id ? shown : null
  const timeoutMs = pendingTimeoutMs(config)
  // A pending attempt past the coach's timeout died while grading: it reads as interrupted.
  const status =
    own && isStalePending({ status: own.status, created_at: own.createdAt }, timeoutMs)
      ? 'failed'
      : own?.status
  const failed =
    own && status === 'failed'
      ? own
      : retried?.scenario.id === scenario.id && retried.status === 'failed'
        ? retried
        : null
  const restored = failed
    ? {
        answer: failed.answer,
        // A follow-up keeps the buyer's line it answered; a first answer re-reads the scenario's.
        ...(failed.parent ? { prompt: failed.prompt, parentAttemptId: failed.parent.id } : {}),
      }
    : undefined
  // Still grading or graded: shown as it is, never offered as a fresh answer box.
  const resumed =
    own && status !== 'failed'
      ? {
          attemptId: own.id,
          request: {
            scenario_id: scenario.id,
            answer: own.answer,
            ...(own.parent ? { prompt: own.prompt, parent_attempt_id: own.parent.id } : {}),
            ...(own.mode === 'voice' && own.speech
              ? { mode: 'voice' as const, speech: own.speech }
              : { mode: 'text' as const }),
          },
          ...(status === 'evaluated' && own.evaluation ? { evaluation: own.evaluation } : {}),
          expiresAt: pendingExpiresAt(own.createdAt, timeoutMs),
        }
      : undefined

  return (
    <PracticeWorkspace
      // A new scenario starts a fresh workspace rather than reusing the previous one's state.
      // Remounts when the shown attempt settles, so a stored score replaces the waiting state.
      key={`${scenario.id}:${status ?? ''}`}
      scenario={toWorkspaceScenario(scenario)}
      criteria={rubricCriteriaSchema.parse(scenario.rubric)}
      restored={restored}
      resumed={resumed}
      interrupted={status === 'failed'}
      voiceEnabled={config?.voice_enabled ?? false}
      isGuest={auth.isAnonymous}
      maxChars={Math.min(config?.max_answer_chars ?? MAX_ANSWER_CHARS, MAX_ANSWER_CHARS)}
    />
  )
}
