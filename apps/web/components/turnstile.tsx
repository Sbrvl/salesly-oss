'use client'

import Script from 'next/script'
import { useEffect, useEffectEvent, useRef, useState } from 'react'

type TurnstileApi = {
  render: (
    element: HTMLElement,
    options: {
      sitekey: string
      callback: (token: string) => void
      'expired-callback': () => void
      'error-callback': () => void
    },
  ) => string
  remove: (id: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

/** Shown when the widget cannot load or run, for example when a blocker stops its script. */
export const turnstileUnavailable =
  'The bot check could not load. Allow challenges.cloudflare.com or sign in with your email.'

/** The widget's callbacks: an error clears the token and is reported, so no button waits forever. */
export function widgetCallbacks(onToken: (token: string | null) => void, onError: () => void) {
  return {
    callback: (token: string) => onToken(token),
    'expired-callback': () => onToken(null),
    'error-callback': () => {
      onToken(null)
      onError()
    },
  }
}

/**
 * Cloudflare Turnstile, loaded from its script tag only when a site key is configured. The token
 * goes to Supabase with the guest sign-in; remount (change the key prop) to get a fresh one.
 */
export function Turnstile({
  siteKey,
  onToken,
  onError,
}: {
  siteKey: string
  onToken: (token: string | null) => void
  onError: () => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const report = useEffectEvent(onToken)
  const fail = useEffectEvent(onError)

  useEffect(() => {
    const api = window.turnstile
    if (!ready || !api || !container.current) return
    const id = api.render(container.current, {
      sitekey: siteKey,
      ...widgetCallbacks(report, fail),
    })
    return () => api.remove(id)
  }, [ready, siteKey])

  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={() => setReady(true)}
        onError={onError}
      />
      <div ref={container} className="min-h-[65px]" />
    </>
  )
}
