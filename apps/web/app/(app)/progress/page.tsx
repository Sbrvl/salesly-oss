import type { Metadata } from 'next'
import Link from 'next/link'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { GoalRing } from '@/components/progress/goal-ring'
import { RecentAttempts } from '@/components/progress/recent-attempts'
import { SkillCards } from '@/components/progress/skill-cards'
import { UpNext } from '@/components/practice/up-next'
import { Button } from '@/components/ui/button'
import { countEvaluatedSince, listAttempts } from '@/lib/data/attempts'
import { getProfile } from '@/lib/data/profile'
import { getSkillProgress } from '@/lib/data/progress'
import { recommendNext } from '@/lib/data/recommend'
import { startOfWeek } from '@/lib/progress'

export const metadata: Metadata = { title: 'Progress' }

export default async function ProgressPage() {
  const [skills, profile, thisWeek, recent, next] = await Promise.all([
    getSkillProgress(),
    getProfile(),
    countEvaluatedSince(startOfWeek(new Date())),
    listAttempts({ limit: 5 }).then(({ attempts }) => attempts),
    recommendNext(),
  ])

  return (
    <>
      <PageHeader
        title="Progress"
        description="How each skill is trending across your graded attempts."
      />
      {skills.length === 0 ? (
        <EmptyState
          title="No progress to show yet"
          description="Your first rep takes about three minutes. Finish one graded attempt and your skills appear here."
          action={
            <Button asChild>
              <Link href="/practice">Start your first rep</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-8">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <GoalRing done={thisWeek} goal={profile?.weekly_goal ?? 3} />
            {next && <UpNext pick={next} heading="Practise next" />}
          </div>
          <section aria-labelledby="skills-heading" className="grid grid-cols-1 gap-3">
            <h2 id="skills-heading" className="text-h3 text-fg">
              Skills by call stage
            </h2>
            <p className="text-small text-muted">
              Each average is the mean of your stored scores for that skill. Open an attempt in
              History to see the criteria and the quotes behind its score.
            </p>
            <SkillCards skills={skills} />
          </section>
          {recent.length > 0 && <RecentAttempts attempts={recent} />}
        </div>
      )}
    </>
  )
}
