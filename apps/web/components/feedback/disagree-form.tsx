'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { submitScoreFeedback } from '@/lib/actions/feedback'

/** "I disagree with this score", with an optional note, kept as calibration data. */
export function DisagreeForm({ attemptId }: { attemptId: string }) {
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [status, setStatus] = useState<'idle' | 'sent' | 'error'>('idle')
  const [pending, startTransition] = useTransition()

  if (status === 'sent') {
    return (
      <p role="status" className="text-small text-muted px-3">
        Thanks. Disagreements are reviewed to calibrate the grader.
      </p>
    )
  }
  if (!open) {
    return (
      <Button variant="ghost" size="sm" className="text-muted w-fit" onClick={() => setOpen(true)}>
        I disagree with this score
      </Button>
    )
  }
  return (
    <form
      className="grid grid-cols-1 gap-2 px-3"
      onSubmit={(event) => {
        event.preventDefault()
        startTransition(async () => {
          const result = await submitScoreFeedback({ attempt_id: attemptId, agrees: false, note })
          setStatus(result.ok ? 'sent' : 'error')
        })
      }}
    >
      <Label htmlFor="disagree-note">What did the grader get wrong? (optional)</Label>
      <Textarea
        id="disagree-note"
        autoFocus
        value={note}
        maxLength={1000}
        onChange={(event) => setNote(event.target.value)}
        className="min-h-16"
      />
      {status === 'error' && (
        <p role="alert" className="text-small text-danger">
          That did not save. Try again.
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? 'Sending…' : 'Send'}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
