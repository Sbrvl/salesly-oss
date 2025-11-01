'use client'

import { LoaderCircleIcon } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

/**
 * A moment whose answer is still grading (the page was reloaded mid-stream): it holds the moment,
 * so no second answer is offered. The page reloads every few seconds until the score is stored.
 */
export function GradingInProgress({ attemptId }: { attemptId: string }) {
  const router = useRouter()
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), 4000)
    return () => clearInterval(timer)
  }, [router])
  return (
    <section
      aria-labelledby="grading-heading"
      className="bg-sunken grid max-w-[68ch] gap-2 rounded-lg p-5"
    >
      <h2 id="grading-heading" className="text-body text-fg flex items-center gap-2 font-medium">
        <LoaderCircleIcon className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
        Still grading your answer
      </h2>
      <p role="status" className="text-small text-muted">
        Your answer to this moment was sent and is being graded. This page moves on once the score
        is stored; you cannot answer the same moment twice.
      </p>
      <Link
        href={`/history/${attemptId}`}
        className="text-small text-accent-text justify-self-start rounded-sm hover:underline"
      >
        Open the attempt in History
      </Link>
    </section>
  )
}
