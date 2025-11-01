/** The coach's note, streamed token by token; a caret marks it as still being written. */
export function CoachSummary({ text, streaming }: { text: string; streaming: boolean }) {
  if (!text) return null
  return (
    <section aria-labelledby="summary-heading" className="grid grid-cols-1 gap-2 px-3">
      <h3 id="summary-heading" className="text-micro text-muted font-mono uppercase">
        Coach
      </h3>
      <p className="text-body text-fg max-w-[68ch] whitespace-pre-wrap">
        {text}
        {streaming && (
          <span
            aria-hidden
            className="bg-accent ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 animate-pulse motion-reduce:animate-none"
          />
        )}
      </p>
    </section>
  )
}
