import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { ProductMock } from './product-mock'

const proof = [
  'Open source, MIT licence',
  'Works with local models through Ollama',
  'Or your own OpenRouter key, about a cent an answer',
]

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative">
      <div className="mx-auto grid max-w-6xl gap-14 px-5 pt-16 pb-20 sm:px-8 sm:pt-24 lg:pb-28">
        <div className="grid max-w-[46rem] gap-6">
          <h1 id="hero-title" className="text-hero text-fg font-serif">
            Practise the hard conversations.{' '}
            <span className="text-muted">See exactly why you scored what you did.</span>
          </h1>
          <p className="text-body sm:text-h3 text-muted max-w-[52ch] sm:font-normal">
            Answer a sales objection or an interview question by text or voice. Every level comes
            with the words from your answer that earned it, and a follow-up to try next.
          </p>
          <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
            <Button asChild size="lg">
              <Link href="/onboarding">Try one answer, no sign-up</Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <a href="#example">See an example</a>
            </Button>
          </div>
          <p className="text-small text-muted">About five minutes. No email, no card.</p>
        </div>
        <div id="example" className="hero-in scroll-mt-24 [animation-delay:120ms]">
          <ProductMock />
          <p className="text-small text-muted mt-3 text-center">
            Hover or tap a quote or a criterion to see which words earned which level.
          </p>
        </div>
        <ul
          aria-label="What you get"
          className="text-small text-muted border-border flex flex-col gap-x-8 gap-y-2 border-t pt-6 sm:flex-row sm:flex-wrap"
        >
          {proof.map((item) => (
            <li key={item} className="flex items-center gap-2">
              <span aria-hidden className="bg-accent size-1 rounded-full" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
