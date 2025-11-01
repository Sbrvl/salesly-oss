import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { EmptyState } from '@/components/empty-state'
import { PracticeWorkspace } from '@/components/practice/practice-workspace'
import { Button } from '@/components/ui/button'
import { getAccessToken, requireUser } from '@/lib/auth'
import { fetchCoachConfig } from '@/lib/coach'
import { getAttempt } from '@/lib/data/attempts'
import { getScenario, toWorkspaceScenario } from '@/lib/data/scenarios'
import { MAX_ANSWER_CHARS } from '@/lib/schemas'

type Props = {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ retry?: string | string[] }>
}

const rubricCriteria = z
  .object({ criteria: z.array(z.object({ id: z.string(), label: z.string() })) })
  .transform(({ criteria }) => criteria.map(({ id, label }) => ({ id, label })))
  .catch([])

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const scenario = await getScenario((await params).slug)
  return { title: scenario?.title ?? 'Scenario' }
}

export default async function ScenarioPage({ params, searchParams }: Props) {
  const auth = await requireUser()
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
          ...(retried.prompt !== scenario.prompt ? { prompt: retried.prompt } : {}),
          ...(retried.parent ? { parentAttemptId: retried.parent.id } : {}),
        }
      : undefined

  return (
    <PracticeWorkspace
      // A new scenario starts a fresh workspace rather than reusing the previous one's state.
      key={scenario.id}
      scenario={toWorkspaceScenario(scenario)}
      criteria={rubricCriteria.parse(scenario.rubric)}
      restored={restored}
      voiceEnabled={config?.voice_enabled ?? false}
      isGuest={auth.isAnonymous}
      maxChars={Math.min(config?.max_answer_chars ?? MAX_ANSWER_CHARS, MAX_ANSWER_CHARS)}
    />
  )
}
