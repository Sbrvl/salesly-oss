import { ChartNoAxesColumnIcon } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { GoalRing } from '@/components/progress/goal-ring'
import { RecentAttempts } from '@/components/progress/recent-attempts'
import { SkillCards } from '@/components/progress/skill-cards'
import { WeakestSkill } from '@/components/progress/weakest-skill'
import { Button } from '@/components/ui/button'
import { countEvaluatedSince, listAttempts } from '@/lib/data/attempts'
import { getProfile } from '@/lib/data/profile'
import { getSkillProgress } from '@/lib/data/progress'
import { pickScenarioForSkill } from '@/lib/data/scenarios'
import { startOfWeek, weakestSkill } from '@/lib/progress'

export const metadata: Metadata = { title: 'Progress' }

export default async function ProgressPage() {
  const [skills, profile, thisWeek, recent] = await Promise.all([
    getSkillProgress(),
    getProfile(),
    countEvaluatedSince(startOfWeek(new Date())),
    listAttempts({ limit: 5 }).then(({ attempts }) => attempts),
  ])
  const weakest = weakestSkill(skills)
  const nextSlug = weakest ? await pickScenarioForSkill(weakest.kind, weakest.skill) : null

  return (
    <>
      <PageHeader
        title="Progress"
        description="How each skill is trending across your graded attempts."
      />
      {skills.length === 0 ? (
        <EmptyState
          icon={ChartNoAxesColumnIcon}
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
            {weakest?.average_score != null && (
              <WeakestSkill
                skill={weakest.skill}
                average={weakest.average_score}
                scenarioSlug={nextSlug}
              />
            )}
          </div>
          <section aria-labelledby="skills-heading" className="grid grid-cols-1 gap-3">
            <h2 id="skills-heading" className="text-h3 text-fg">
              Skills
            </h2>
            <SkillCards skills={skills} />
          </section>
          {recent.length > 0 && <RecentAttempts attempts={recent} />}
        </div>
      )}
    </>
  )
}
