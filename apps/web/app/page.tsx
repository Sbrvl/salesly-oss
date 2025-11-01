import type { Metadata } from 'next'
import { Delivery } from '@/components/landing/delivery'
import { Explainable } from '@/components/landing/explainable'
import { Hero } from '@/components/landing/hero'
import { HowItWorks } from '@/components/landing/how-it-works'
import { LimitsAndFaq } from '@/components/landing/limits-faq'
import { OpenSource } from '@/components/landing/open-source'
import { ProgressMemory } from '@/components/landing/progress-memory'
import { ClosingCta, SiteFooter } from '@/components/landing/site-footer'
import { SiteNav } from '@/components/landing/site-nav'

export const metadata: Metadata = {
  title: { absolute: 'Salesly: practise the tech sales call before you’re on it' },
}

export default function LandingPage() {
  return (
    <>
      <a
        href="#main"
        className="bg-surface text-small sr-only z-50 rounded-md px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <SiteNav />
      <main id="main">
        <Hero />
        <HowItWorks />
        <Explainable />
        <Delivery />
        <ProgressMemory />
        <OpenSource />
        <LimitsAndFaq />
        <ClosingCta />
      </main>
      <SiteFooter />
    </>
  )
}
