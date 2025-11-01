import Link from 'next/link'
import { Wordmark } from '@/components/logo'
import { Button } from '@/components/ui/button'
import { repoUrl } from './links'

const links = [
  { href: '#how-it-works', label: 'How it works' },
  { href: '#open-source', label: 'Open source' },
  { href: repoUrl, label: 'GitHub' },
]

export function SiteNav() {
  return (
    <header className="border-border/70 bg-bg/85 sticky top-0 z-40 border-b backdrop-blur-md">
      <nav
        aria-label="Main"
        className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8"
      >
        <Link href="/" className="flex rounded-md" aria-label="Salesly home">
          <Wordmark />
        </Link>
        <ul className="hidden items-center gap-1 md:flex">
          {links.map(({ href, label }) => (
            <li key={label}>
              <a
                href={href}
                className="text-small text-muted hover:text-fg rounded-md px-3 py-1.5 transition-colors duration-120"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-1">
          <Button asChild variant="ghost" className="hidden sm:inline-flex">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button asChild>
            <Link href="/onboarding">Start practising</Link>
          </Button>
        </div>
      </nav>
    </header>
  )
}
