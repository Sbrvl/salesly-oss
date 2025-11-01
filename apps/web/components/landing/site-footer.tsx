import Link from 'next/link'
import { Wordmark } from '@/components/logo'
import { Pip } from '@/components/pip'
import { Button } from '@/components/ui/button'
import { repoUrl } from './links'
import { Reveal } from './reveal'

export function ClosingCta() {
  return (
    <section aria-labelledby="closing-title" className="my-10 px-3 lg:my-14">
      <div className="bg-brand text-brand-fg mx-auto max-w-[88rem] rounded-xl">
        <Reveal className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_auto] lg:py-24">
          <div className="grid justify-items-start gap-8">
            <h2 id="closing-title" className="text-display max-w-[20ch]">
              Your next call is already on the calendar. Practise it first.
            </h2>
            <Button asChild size="lg" variant="ink">
              <Link href="/onboarding">Try one answer, no sign-up</Link>
            </Button>
          </div>
          <Pip state="cheering" className="hidden size-40 lg:block" />
        </Reveal>
      </div>
    </section>
  )
}

const links = [
  { href: '#how-it-works', label: 'How it works' },
  { href: '#open-source', label: 'Open source' },
  { href: repoUrl, label: 'GitHub' },
  { href: '/login', label: 'Sign in' },
]

export function SiteFooter() {
  return (
    <footer>
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 pt-4 pb-12 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="grid gap-2">
          <Wordmark />
          <p className="text-small text-muted">Open source under the MIT licence.</p>
        </div>
        <nav aria-label="Footer">
          <ul className="text-micro flex flex-wrap gap-x-6 gap-y-2 font-mono uppercase">
            {links.map(({ href, label }) => (
              <li key={label}>
                <a href={href} className="text-muted hover:text-fg transition-colors duration-120">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  )
}
