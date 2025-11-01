import { HistoryIcon } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { EmptyState } from '@/components/empty-state'
import { HistoryView } from '@/components/history/history-view'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { listAttempts } from '@/lib/data/attempts'

export const metadata: Metadata = { title: 'History' }

export default async function HistoryPage() {
  const { attempts, next } = await listAttempts()
  return (
    <>
      <PageHeader
        title="History"
        description="Every answer you have submitted, grouped by scenario so each retry shows what changed."
      />
      {attempts.length > 0 ? (
        <HistoryView initial={attempts} next={next} />
      ) : (
        <EmptyState
          icon={HistoryIcon}
          title="No attempts yet"
          description="Your first rep takes about five minutes. Scores and feedback will collect here."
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
