import Link from 'next/link'
import { Pip } from '@/components/pip'
import { Button } from '@/components/ui/button'
import { ProductMock } from './product-mock'

const proof = [
  'Open source, MIT licence',
  'Works with local models through Ollama',
  'Or your own OpenRouter key, about a cent an answer',
]

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="px-3 pt-3 pb-10 lg:pb-14">
      <div className="bg-brand text-brand-fg relative mx-auto max-w-[88rem] rounded-xl px-5 pt-14 pb-36 sm:px-10 sm:pt-16 sm:pb-40">
        <Pip className="absolute top-6 right-8 hidden size-20 lg:block" />
        <div className="mx-auto grid max-w-6xl gap-6 sm:px-8">
          <h1 id="hero-title" className="text-hero">
            Practise the tech sales call before you’re on it.{' '}
            <span className="mt-2 block text-[0.56em] leading-[1.1] tracking-[-0.02em]">
              See <span className="swipe swipe-in [--swipe:oklch(1_0_0)]">exactly why</span> each
              answer scored what it did.
            </span>
          </h1>
          <p className="text-body-lg max-w-[52ch]">
            A Head of Platform balks at usage pricing. A CISO wants your subprocessor list. Say what
            you would say on the call, out loud or typed, and see the words that earned each level,
            then the buyer’s next line to try.
          </p>
          <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
            <Button asChild size="lg" variant="ink">
              <Link href="/onboarding">Try one answer, no sign-up</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="secondary"
              className="text-ink border-transparent bg-white hover:bg-white/85"
            >
              <a href="#example">See an example</a>
            </Button>
            <p className="text-small sm:ml-2">About five minutes. No email, no card.</p>
          </div>
        </div>
      </div>
      <div className="relative mx-auto -mt-28 max-w-6xl px-2 sm:-mt-32 sm:px-8">
        <div id="example" className="hero-in scroll-mt-24 [animation-delay:120ms]">
          <ProductMock />
          <p className="text-small text-muted mt-3 text-center">
            Hover or tap a quote or a criterion to see which words earned which level.
          </p>
        </div>
        <div className="mt-10 flex items-center gap-4">
          <span aria-hidden className="hatch hidden h-3 flex-1 sm:block" />
          <ul aria-label="What you get" className="flex flex-wrap justify-center gap-2">
            {proof.map((item) => (
              <li
                key={item}
                className="border-border bg-surface text-micro text-muted rounded-full border px-3 py-1.5 font-mono uppercase"
              >
                {item}
              </li>
            ))}
          </ul>
          <span aria-hidden className="hatch hidden h-3 flex-1 sm:block" />
        </div>
      </div>
    </section>
  )
}
