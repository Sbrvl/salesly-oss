import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { AttemptDetailView } from '@/components/history/attempt-detail'
import { getAttempt } from '@/lib/data/attempts'

type Props = { params: Promise<{ attemptId: string }> }

export const metadata: Metadata = { title: 'Attempt' }

export default async function AttemptPage({ params }: Props) {
  const detail = await getAttempt((await params).attemptId)
  if (!detail) notFound()
  return <AttemptDetailView detail={detail} wide />
}
