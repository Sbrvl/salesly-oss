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
import { MAX_ANSWER_CHARS, rubricCriteriaSchema } from '@/lib/schemas'

type Props = {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ retry?: string | string[] }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const scenario = await getScenario((await params).slug)
  return { title: scenario?.title ?? 'Scenario' }
}

export default async function ScenarioPage({ params, searchParams }: Props) {
  const { auth } = await requirePersonalised()
  const { retry } = await searchParams
  const [scenario, config, retried] = await Promise.all([
    getScenario((await params).slug),
    getAccessToken(auth).then(fetchCoachConfig),
    // The answer comes from the database under RLS, never from the URL.
    typeof retry === 'string' ? getAttempt(retry) : null,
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
  const restored =
    retried && retried.scenario.id === scenario.id && retried.status === 'failed'
      ? {
          answer: retried.answer,
          // A follow-up keeps the buyer's line it answered; a first answer re-reads the scenario's.
          ...(retried.parent ? { prompt: retried.prompt, parentAttemptId: retried.parent.id } : {}),
        }
      : undefined

  return (
    <PracticeWorkspace
      // A new scenario starts a fresh workspace rather than reusing the previous one's state.
      key={scenario.id}
      scenario={toWorkspaceScenario(scenario)}
      criteria={rubricCriteriaSchema.parse(scenario.rubric)}
      restored={restored}
      voiceEnabled={config?.voice_enabled ?? false}
      isGuest={auth.isAnonymous}
      maxChars={Math.min(config?.max_answer_chars ?? MAX_ANSWER_CHARS, MAX_ANSWER_CHARS)}
    />
  )
}
