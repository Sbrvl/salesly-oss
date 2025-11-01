import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { EmptyState } from '@/components/empty-state'
import { NextMoment } from '@/components/practice/next-moment'
import { PracticeWorkspace } from '@/components/practice/practice-workspace'
import { RoundProgress } from '@/components/practice/round-progress'
import { RoundSummary } from '@/components/practice/round-summary'
import { Button } from '@/components/ui/button'
import { getAccessToken } from '@/lib/auth'
import { fetchCoachConfig } from '@/lib/coach'
import { getAttempt } from '@/lib/data/attempts'
import { recommendNext } from '@/lib/data/recommend'
import { requirePersonalised } from '@/lib/data/profile'
import { getRound } from '@/lib/data/rounds'
import { renderScenario, toWorkspaceScenario } from '@/lib/data/scenarios'
import { currentMoment } from '@/lib/rounds'
import { MAX_ANSWER_CHARS, rubricCriteriaSchema } from '@/lib/schemas'

export const metadata: Metadata = { title: 'Random round' }

export default async function RoundPage({ params }: { params: Promise<{ id: string }> }) {
  const { auth } = await requirePersonalised()
  const loaded = await getRound((await params).id)
  if (!loaded) notFound()
  const { round, moments } = loaded
  const index = currentMoment(moments)
  if (index === null) return <RoundSummary moments={moments} next={await recommendNext()} />

  if (round.abandoned_at) {
    const answered = moments.filter((m) => m.attempt).length
    return (
      <EmptyState
        mood="hmm"
        title="Round ended: you started a new one"
        description={`Starting a round ends the one before it. You answered ${answered} of ${moments.length} moments here; those scores stay in your history.`}
        action={
          <Button asChild>
            <Link href="/practice/rounds/latest">Go to your new round</Link>
          </Button>
        }
      />
    )
  }

  const moment = moments[index]!
  const [scenario, config, pending] = await Promise.all([
    renderScenario(moment.scenario),
    getAccessToken(auth).then(fetchCoachConfig),
    moment.live?.status === 'pending' ? getAttempt(moment.live.id) : null,
  ])
  // A round mixes product areas only when the user's area had too few scenarios when it was drawn.
  const mixed = new Set(moments.map((m) => m.scenario.product_area)).size > 1
  const lastOpen = moments.slice(index + 1).every((m) => m.retired)
  return (
    <>
      <RoundProgress
        index={index}
        moments={moments.map((m) => ({ stage: m.scenario.call_stage, retired: m.retired }))}
        note={
          mixed
            ? 'This round mixes product areas: yours had too few scenarios when it was drawn.'
            : null
        }
      />
      {moment.live?.status === 'failed' && (
        <p role="status" className="bg-sunken text-small text-fg mb-6 rounded-md px-4 py-3">
          Your last answer to this moment could not be graded, so you can answer it again.
        </p>
      )}
      <PracticeWorkspace
        key={scenario.id}
        scenario={toWorkspaceScenario(scenario)}
        criteria={rubricCriteriaSchema.parse(scenario.rubric)}
        voiceEnabled={config?.voice_enabled ?? false}
        isGuest={auth.isAnonymous}
        maxChars={Math.min(config?.max_answer_chars ?? MAX_ANSWER_CHARS, MAX_ANSWER_CHARS)}
        resumed={
          pending
            ? {
                attemptId: pending.id,
                request: {
                  scenario_id: scenario.id,
                  answer: pending.answer,
                  round_id: round.id,
                  ...(pending.mode === 'voice' && pending.speech
                    ? { mode: 'voice', speech: pending.speech }
                    : { mode: 'text' }),
                },
              }
            : undefined
        }
        round={{ id: round.id, next: <NextMoment last={lastOpen} /> }}
      />
    </>
  )
}
