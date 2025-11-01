import { ChartNoAxesColumnIcon } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { SkillTable } from '@/components/progress/skill-table'
import { Button } from '@/components/ui/button'
import { getSkillProgress } from '@/lib/data/progress'

export const metadata: Metadata = { title: 'Progress' }

export default async function ProgressPage() {
  const skills = await getSkillProgress()
  return (
    <>
      <PageHeader
        title="Progress"
        description="How each skill is trending across your graded attempts."
      />
      {skills.length > 0 ? (
        <SkillTable skills={skills} />
      ) : (
        <EmptyState
          icon={ChartNoAxesColumnIcon}
          title="No progress to show yet"
          description="Finish one graded attempt and your skills will appear here."
          action={
            <Button asChild>
              <Link href="/practice">Start practising</Link>
            </Button>
          }
        />
      )}
    </>
  )
}
