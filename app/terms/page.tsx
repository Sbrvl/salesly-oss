import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = {
  title: "Terms of Service | Salesly",
  description: "Salesly Terms of Service",
}

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-background text-zinc-100">
      <div className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="mb-8 text-3xl font-bold tracking-tight">Terms of Service</h1>
        <p className="mb-6 text-sm text-zinc-500">Last updated: 2025</p>

        <div className="space-y-8 text-zinc-300">
          <section>
            <h2 className="mb-3 text-xl font-semibold text-zinc-100">Acceptance</h2>
            <p>
              By using Salesly, you agree to these Terms of Service. If you do not agree, please do not use the
              platform.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-xl font-semibold text-zinc-100">Use of Service</h2>
            <p>
              Salesly provides AI-powered sales training. You may use the platform for personal or professional
              development. You agree not to misuse the service, attempt to reverse-engineer our systems, or use it for
              any unlawful purpose.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-xl font-semibold text-zinc-100">Account</h2>
            <p>
              You are responsible for maintaining the confidentiality of your account and for all activity that occurs
              under it. You must provide accurate information during registration.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-xl font-semibold text-zinc-100">Termination</h2>
            <p>
              We may suspend or terminate your access to the service at any time for violations of these terms or for
              any other reason at our discretion.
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
