import { CompassIcon } from 'lucide-react'
import Link from 'next/link'
import { EmptyState } from '@/components/empty-state'
import { Button } from '@/components/ui/button'

export default function AppNotFound() {
  return (
    <EmptyState
      icon={CompassIcon}
      title="Nothing here"
      description="This scenario or page does not exist, or it is not yours."
      action={
        <Button asChild>
          <Link href="/practice">Back to practice</Link>
        </Button>
      }
    />
  )
}
