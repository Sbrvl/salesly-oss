import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = {
  title: "Privacy Policy | Salesly",
  description: "Salesly Privacy Policy",
}

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background text-zinc-100">
      <div className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="mb-8 text-3xl font-bold tracking-tight">Privacy Policy</h1>
        <p className="mb-6 text-sm text-zinc-500">Last updated: 2025</p>

        <div className="space-y-8 text-zinc-300">
          <section>
            <h2 className="mb-3 text-xl font-semibold text-zinc-100">Data We Collect</h2>
            <p>
              We collect information you provide during sign-up and onboarding, including your name, email, job title,
              industry, and product description. We also store your practice results and feedback to personalize your
              experience.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-xl font-semibold text-zinc-100">How We Use It</h2>
            <p>
              We use your data to power the AI-driven sales training, generate personalized scenarios, and display your
              progress on the leaderboard. We do not sell your personal information to third parties.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-xl font-semibold text-zinc-100">Cookies</h2>
            <p>
              We use cookies for authentication and session management. These are essential for the platform to function
              correctly.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-xl font-semibold text-zinc-100">Data Security</h2>
            <p>
              We store your data securely and use industry-standard practices to protect it. Access to your personal
              information is restricted to authorized personnel only.
            </p>
          </section>
        </div>

        <Link href="/" className="mt-12 inline-block text-blue-400 hover:underline">
          Back to Home
        </Link>
      </div>
    </div>
  )
}
