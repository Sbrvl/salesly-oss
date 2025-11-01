import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { NextMoment } from '@/components/practice/next-moment'
import { PracticeWorkspace } from '@/components/practice/practice-workspace'
import { RoundProgress } from '@/components/practice/round-progress'
import { RoundSummary } from '@/components/practice/round-summary'
import { getAccessToken, requireUser } from '@/lib/auth'
import { fetchCoachConfig } from '@/lib/coach'
import { recommendNext } from '@/lib/data/recommend'
import { getProfile } from '@/lib/data/profile'
import { getRound } from '@/lib/data/rounds'
import { renderScenario, toWorkspaceScenario } from '@/lib/data/scenarios'
import { currentMoment } from '@/lib/rounds'
import { MAX_ANSWER_CHARS, rubricCriteriaSchema } from '@/lib/schemas'

export const metadata: Metadata = { title: 'Random round' }

export default async function RoundPage({ params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser()
  const loaded = await getRound((await params).id)
  if (!loaded) notFound()
  const { round, moments } = loaded
  const index = currentMoment(moments)
  if (index === null) return <RoundSummary moments={moments} next={await recommendNext()} />

  const [scenario, config, profile] = await Promise.all([
    renderScenario(moments[index]!.scenario),
    getAccessToken(auth).then(fetchCoachConfig),
    getProfile(),
  ])
  // The database fills a round from other areas when the user's has too few active scenarios.
  const borrowed = moments.filter((m) => m.scenario.product_area !== profile?.product_area).length
  return (
    <>
      <RoundProgress
        index={index}
        stages={moments.map(({ scenario: s }) => s.call_stage)}
        note={
          borrowed > 0
            ? `${borrowed} of these moments come from other product areas: yours has too few scenarios so far.`
            : null
        }
      />
      <PracticeWorkspace
        key={scenario.id}
        scenario={toWorkspaceScenario(scenario)}
        criteria={rubricCriteriaSchema.parse(scenario.rubric)}
        voiceEnabled={config?.voice_enabled ?? false}
        isGuest={auth.isAnonymous}
        maxChars={Math.min(config?.max_answer_chars ?? MAX_ANSWER_CHARS, MAX_ANSWER_CHARS)}
        round={{ id: round.id, next: <NextMoment last={index === moments.length - 1} /> }}
      />
    </>
  )
}
