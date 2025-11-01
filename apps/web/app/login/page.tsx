import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { LoginForm } from '@/components/auth/login-form'
import { Wordmark } from '@/components/logo'
import { getAuth } from '@/lib/auth'
import { safeNextPath } from '@/lib/navigation'

export const metadata: Metadata = { title: 'Sign in' }

const errors: Record<string, string> = {
  link: 'That sign-in link has expired or was already used. Request a new one.',
  guest: 'Guest sessions are unavailable right now. Sign in with your email instead.',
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
    <main className="bg-sunken grid min-h-dvh place-items-center px-6 py-16">
      <div className="w-full max-w-90">
        <Link href="/" className="mb-10 inline-flex rounded-md">
          <Wordmark />
        </Link>
        <h1 className="text-h2 text-fg">{isGuest ? 'Save your progress' : 'Sign in to Salesly'}</h1>
        <p className="text-small text-muted mt-2 mb-8">
          {isGuest
            ? 'Add your email to keep this guest history. We send a link, no password to remember.'
            : 'We email you a link, no password to remember. Or try it first as a guest.'}
        </p>
        <LoginForm next={next} error={error} isGuest={isGuest} />
      </div>
    </main>
  )
}
