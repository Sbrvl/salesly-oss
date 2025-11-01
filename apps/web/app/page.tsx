import Link from 'next/link'
import { Wordmark } from '@/components/logo'
import { Button } from '@/components/ui/button'

export default function HomePage() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-6">
      <header className="flex h-14 items-center justify-between">
        <Wordmark />
        <Button asChild variant="ghost">
          <Link href="/login">Sign in</Link>
        </Button>
      </header>
      <main className="flex flex-1 flex-col justify-center gap-6 pb-32">
        <h1 className="text-display text-fg max-w-[18ch]">
          Practise the hard conversations before they happen.
        </h1>
        <p className="text-body text-muted max-w-[56ch]">
          Answer a sales objection or an interview question by text or voice. Every score comes with
          the words from your answer that earned it, and a follow-up to try next.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href="/login">Try a rep, no account needed</Link>
          </Button>
          <Button asChild size="lg" variant="secondary">
            <Link href="/practice">Open the library</Link>
          </Button>
        </div>
      </main>
    </div>
  )
}
