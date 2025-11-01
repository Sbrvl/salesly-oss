import Link from 'next/link'
import { Wordmark } from '@/components/logo'
import { Button } from '@/components/ui/button'
import { repoUrl } from './links'
import { Reveal } from './reveal'

export function ClosingCta() {
  return (
    <section aria-labelledby="closing-title">
      <Reveal className="mx-auto grid max-w-6xl justify-items-start gap-6 px-5 py-24 sm:px-8 lg:py-32">
        <h2 id="closing-title" className="text-hero text-fg max-w-[18ch] font-serif">
          Your next hard conversation is coming.{' '}
          <span className="text-muted">Practise it first.</span>
        </h2>
        <Button asChild size="lg">
          <Link href="/onboarding">Try one answer, no sign-up</Link>
        </Button>
      </Reveal>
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
    <footer className="border-border border-t">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="grid gap-2">
          <Wordmark />
          <p className="text-small text-muted">Open source under the MIT licence.</p>
        </div>
        <nav aria-label="Footer">
          <ul className="text-small flex flex-wrap gap-x-6 gap-y-2">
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
