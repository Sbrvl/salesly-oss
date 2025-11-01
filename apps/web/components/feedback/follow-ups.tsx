import { CornerDownRightIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** Questions that probe the gaps; each can start a retry with that question as the prompt. */
export function FollowUps({
  questions,
  onAnswer,
}: {
  questions: string[]
  onAnswer?: (question: string) => void
}) {
  if (questions.length === 0) return null
  return (
    <section aria-labelledby="follow-ups-heading" className="grid grid-cols-1 gap-2 px-3">
      <h3 id="follow-ups-heading" className="text-micro text-muted font-mono uppercase">
        Follow-up questions
      </h3>
      <ul className="grid grid-cols-1 gap-2">
        {questions.map((question) => (
          <li
            key={question}
            className="bg-sunken flex flex-wrap items-center justify-between gap-3 rounded-md px-3 py-2.5"
          >
            <p className="text-small text-fg min-w-0 flex-1">{question}</p>
            {onAnswer && (
              <Button size="sm" variant="secondary" onClick={() => onAnswer(question)}>
                <CornerDownRightIcon aria-hidden />
                Answer this
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
