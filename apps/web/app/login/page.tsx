import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { LoginForm } from '@/components/auth/login-form'
import { Wordmark } from '@/components/logo'
import { Pip } from '@/components/pip'
import { getAuth } from '@/lib/auth'
import { safeNextPath } from '@/lib/navigation'

export const metadata: Metadata = { title: 'Sign in' }

const errors: Record<string, string> = {
  link: 'That sign-in link has expired or was already used. Request a new one.',
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const next = safeNextPath(params.next)
  const auth = await getAuth()
  if (auth && !auth.isAnonymous) redirect(next)
  const isGuest = auth?.isAnonymous === true
  const error = typeof params.error === 'string' ? errors[params.error] : undefined

  return (
    <div className="bg-bg grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <main className="flex flex-col px-6 py-10 sm:px-16 lg:px-20">
        <Link href="/" className="self-start rounded-md">
          <Wordmark />
        </Link>
        <div className="my-auto w-full max-w-90 py-16">
          <h1 className="text-h1 text-fg">
            {isGuest ? 'Save your progress' : 'Sign in to Salesly'}
          </h1>
          <p className="text-body text-muted mt-2 mb-8">
            {isGuest
              ? 'Add your email to keep this guest history. We send a link, no password to remember.'
              : 'We email you a link, no password to remember. Or try it first as a guest.'}
          </p>
          <LoginForm next={next} error={error} isGuest={isGuest} />
        </div>
      </main>
      <div aria-hidden className="hidden p-3 lg:block">
        <div className="bg-brand text-brand-fg grid h-full place-content-center justify-items-center gap-8 rounded-xl p-12">
          <Pip className="size-40" />
          <p className="text-display max-w-[14ch] text-center">
            See <span className="swipe [--swipe:oklch(1_0_0)]">exactly why</span> you scored what
            you did.
          </p>
        </div>
      </div>
    </div>
  )
}
